/**
 * Automatic ingredient → instruction linking on write (#1078).
 *
 * Linking used to run only behind explicit "Run linking" clicks (the
 * recipe editor and the Admin Data Quality page), so imports landed
 * with zero links and creates/edit-saves stored whatever references
 * the client happened to send. Two layers now run automatically:
 *
 * 1. The deterministic matcher (#643 tranche 2a) runs on EVERY write
 *    that carries ingredients/instructions — create, import, and
 *    edit/version save — through `withDeterministicIngredientLinks`.
 *    It is free, instant, and has no external failure mode. Its
 *    matches are UNIONED with any references the caller already sent:
 *    author-assigned or previously AI-produced links are never dropped
 *    by an automatic pass.
 * 2. The AI completion layer (#643 tranche 2b, `linkIngredientsWithAi`)
 *    runs ONCE at import — where the unlinked backlog is born — via
 *    `applyImportAiIngredientLinks`. It is a metered call that can
 *    fail, so it runs after the import's save has committed and never
 *    fails the import: the function itself already falls back to the
 *    matcher-only proposal on AI-layer failures (#1077), and any other
 *    failure here is logged and swallowed, leaving the matcher links
 *    from layer 1 in place. When the #1068 finalize pass already ran
 *    the AI pass pre-save, its proposal is persisted through
 *    `applyAiIngredientLinkProposal` instead — still one AI call per
 *    import total. In the editor, AI linking stays the manual
 *    "Run linking" enhancement on top of the always-present matcher
 *    links.
 */

import {randomUUID} from 'node:crypto';

import type {
  IngredientInput,
  InstructionInput,
  RecipeDetail,
  VersionCreatedVia,
} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  linkIngredientsWithAi,
  type IngredientLinkProposal,
} from './linkIngredientsWithAi.js';
import {matchInstructionIngredients} from './matchInstructionIngredients.js';
import {scheduleFixupNutritionCoverage} from './nutrition/fixupCoverage.js';
import {serverLog} from './posthogLogs.js';

type QueryFn = typeof defaultQuery;

type LinkableInput = {
  ingredients: IngredientInput[];
  instructions: InstructionInput[];
};

/**
 * Return a copy of the input whose instructions carry the deterministic
 * matcher's links, unioned with any references already present.
 * Ingredients without an ID get one assigned here (instead of letting
 * the database generate it) so the matcher can reference them; the
 * insert path already accepts caller-supplied IDs. Pure apart from
 * UUID generation — the input object is not mutated.
 */
export const withDeterministicIngredientLinks = <T extends LinkableInput>(
  input: T,
): T => {
  const ingredients = input.ingredients.map(ingredient => ({
    ...ingredient,
    id: ingredient.id ?? randomUUID(),
  }));
  const {referencesByInstructionId} = matchInstructionIngredients(
    ingredients.map(({id, name, kind}) => ({id, name, kind})),
    input.instructions.map((instruction, index) => ({
      id: String(index),
      body: instruction.body,
      kind: instruction.kind,
    })),
  );
  const instructions = input.instructions.map((instruction, index) => {
    if ((instruction.kind ?? 'step') === 'heading') return instruction;
    /* c8 ignore next -- matchInstructionIngredients sets an entry for every instruction, so the get always hits */
    const matched = referencesByInstructionId.get(String(index)) ?? [];
    const merged = [...(instruction.ingredientReferences ?? [])];
    for (const id of matched) {
      if (!merged.includes(id)) merged.push(id);
    }
    return {...instruction, ingredientReferences: merged};
  });
  return {...input, ingredients, instructions};
};

/** Creation paths that are imports — the AI layer runs once for these. */
const IMPORT_AI_LINKING_CREATED_VIA: ReadonlySet<VersionCreatedVia> =
  new Set(['import_url', 'import_image', 'import_text', 'import_bulk']);

export const isImportCreatedVia = (createdVia: VersionCreatedVia): boolean =>
  IMPORT_AI_LINKING_CREATED_VIA.has(createdVia);

const UPDATE_INSTRUCTION_REFERENCES_SQL = `
  update instructions set ingredient_references = $2
  where id = $1 and recipe_version_id = $3
`;

/**
 * Persist an already-computed AI linking proposal as the saved
 * version's stored links. NEVER throws (same contract as
 * `applyImportAiIngredientLinks` below): on any failure the matcher
 * links written by the save remain in place.
 *
 * Instruction IDs in the proposal are resolved against the saved
 * detail: a direct ID match wins; otherwise a numeric ID is treated
 * as the instruction's list index — the form the pre-save finalize
 * pass (#1068) uses, since input instructions carry no IDs yet. This
 * is what lets the save layer reuse finalize's single AI pass
 * (#1078: one pass per import) instead of calling the AI again
 * post-save.
 */
export const applyAiIngredientLinkProposal = async (
  detail: RecipeDetail,
  proposal: IngredientLinkProposal,
  queryFn: QueryFn,
): Promise<boolean> => {
  try {
    const instructionIds = new Set(
      detail.instructions.map(instruction => instruction.id),
    );
    for (const link of proposal.links) {
      let instructionId = link.instructionId;
      if (!instructionIds.has(instructionId)) {
        const index = /^\d+$/.test(instructionId)
          ? Number(instructionId)
          : -1;
        const byIndex =
          index >= 0 ? detail.instructions[index]?.id : undefined;
        if (!byIndex) continue;
        instructionId = byIndex;
      }
      await queryFn(UPDATE_INSTRUCTION_REFERENCES_SQL, [
        instructionId,
        JSON.stringify(link.ingredientIds),
        detail.versionId,
      ]);
    }
    // #1386: the linking pass is an AI fix-up — once its proposal is
    // persisted, the version runs the ONE shared coverage resolution
    // (refreshRecipeNutrition, via the fix-up helper), so a line the
    // recipe already carried uncounted (a quantity-less garnish, a
    // scoop-unit protein powder) comes out counted or flagged
    // estimated after linking, exactly as it would at import. The
    // import save already scheduled one refresh, but it is deferred
    // and may run before these links land; this pass re-runs it
    // after them.
    scheduleFixupNutritionCoverage(detail.versionId, queryFn);
    return true;
  } catch (error) {
    serverLog('warn', 'Import AI ingredient linking failed; matcher links kept', {
      recipeId: detail.id,
      versionId: detail.versionId,
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
};

/**
 * Run the AI linking pass for a freshly imported recipe's saved detail
 * and persist the proposal as the version's stored links (the import
 * itself is the acceptance step, exactly like the admin DQ action).
 * Returns true when the proposal was persisted. NEVER throws: an AI
 * pass must not fail an import that has already committed — on any
 * failure the matcher links written by the save remain in place.
 */
export const applyImportAiIngredientLinks = async (
  detail: RecipeDetail,
  queryFn: QueryFn,
): Promise<boolean> => {
  let proposal: IngredientLinkProposal;
  try {
    proposal = await linkIngredientsWithAi(
      detail.ingredients.map(({id, name, kind}) => ({id, name, kind})),
      detail.instructions.map(({id, body, kind}) => ({id, body, kind})),
      // #1081: an `original` recipe never receives rewordedSteps.
      // (Import linking persists links only — rewordings from this
      // pass are propose-only and are never applied at import.)
      {provenanceSource: detail.provenance?.source ?? null},
    );
  } catch (error) {
    serverLog('warn', 'Import AI ingredient linking failed; matcher links kept', {
      recipeId: detail.id,
      versionId: detail.versionId,
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
  return applyAiIngredientLinkProposal(detail, proposal, queryFn);
};
