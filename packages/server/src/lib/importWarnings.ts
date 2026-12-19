/**
 * Import-time recipe warnings (#1068).
 *
 * Warnings used to be computed only at view time, so an imported
 * recipe could land with warnings its importer never saw. This module
 * runs the same pure computation (`computeRecipeWarnings`,
 * @eciperay/client) inside the import pipeline, on the candidate
 * recipe BEFORE it is saved:
 *
 * 1. Detect — the candidate input first gets deterministic ingredient
 *    references via the existing matcher (`withDeterministicIngredientLinks`,
 *    Stephen's approved Option A for #1068's open question), so the
 *    unmentioned-ingredient warning kind can fire on imports too.
 * 2. Repair — collective-mention findings (the repairable kind) are
 *    fed into the existing AI linking pass (`linkIngredientsWithAi`,
 *    the #1081 machinery): its validated `rewordedSteps` expand a
 *    collective ("chop all salad ingredients") to the named
 *    ingredients, and its links are merged in. The repaired input is
 *    re-checked and only the repaired version is saved. This pass IS
 *    the import's one AI linking pass (#1078): the proposal is
 *    returned so the save layer can persist it post-save instead of
 *    calling the AI a second time.
 *    #1083 hooks in here too: missing-step signals derivable from
 *    the linked input (`missingStepSignalsForRecipe`) are fed into
 *    the same pass, which runs its repair step FIRST (reparse of the
 *    source URL, then AI completion) and links the completed data.
 *    #1083 repairs stay propose-only at import — they ride the
 *    proposal, but the merge below only writes links/rewordings for
 *    the recipe's own rows (repaired rows carry proposal IDs, which
 *    the index/ingredient guards skip), so no repaired row is
 *    persisted here.
 * 3. Surface — whatever warnings remain after repair are returned to
 *    the caller and ride the import response, so the importer sees
 *    them at import time. Non-repairable findings (missing-ingredient
 *    matcher hits — false positives or source-author choices — and
 *    unmentioned ingredients) are surfaced only, never silently
 *    rewritten.
 *
 * Repair NEVER fails an import: any failure in the AI pass leaves the
 * deterministically-linked input and its warnings in place, mirroring
 * `applyImportAiIngredientLinks`' swallow-and-log contract.
 */

import {
  computeRecipeWarnings,
  type RecipeWarning,
} from '@eciperay/client/recipeWarnings';
import type {RecipeDetail, RecipeInput} from '@eciperay/types';

import {withDeterministicIngredientLinks} from './autoLinkIngredients.js';
import {
  linkIngredientsWithAi,
  type IngredientLinkProposal,
} from './linkIngredientsWithAi.js';
import {serverLog} from './posthogLogs.js';
import {
  missingStepSignalsForRecipe,
  type RepairSignal,
  type ReparsedRecipe,
} from './repairRecipe.js';
import {reparseRecipeSource} from './reparseRecipeSource.js';

export type {RecipeWarning};

type LinkFn = (
  ingredients: {id: string; name: string; kind?: string}[],
  instructions: {id: string; body: string; kind?: string}[],
  options?: {
    provenanceSource?: string | null;
    repairSignals?: RepairSignal[];
    reparseSource?: () => Promise<ReparsedRecipe | null>;
  },
) => Promise<IngredientLinkProposal>;

/**
 * The warnable projection of an input whose ingredients all carry IDs
 * (post `withDeterministicIngredientLinks`): `computeRecipeWarnings`
 * reads only ingredient id/name and instruction stepNumber/body/
 * ingredientReferences, so the projection is exact.
 */
const warningsForInput = (input: RecipeInput): RecipeWarning[] => {
  const warnable = {
    ingredients: input.ingredients.map(ingredient => ({
      /* c8 ignore next -- warningsForInput only receives the linked input, whose ingredients all carry assigned ids */
      id: ingredient.id ?? '',
      name: ingredient.name,
    })),
    instructions: input.instructions.map(instruction => ({
      stepNumber: instruction.stepNumber,
      body: instruction.body,
      ingredientReferences: instruction.ingredientReferences ?? [],
    })),
  };
  return computeRecipeWarnings(
    warnable as Pick<RecipeDetail, 'ingredients' | 'instructions'>,
  );
};

/** Warnings for a saved recipe detail — exactly what view time computes. */
export const warningsForDetail = (detail: RecipeDetail): RecipeWarning[] =>
  computeRecipeWarnings(detail);

export type FinalizedImportInput = {
  /** The input to save: deterministically linked, collectives repaired where the AI pass could. */
  input: RecipeInput;
  /** Warnings remaining AFTER repair — the ones the import response surfaces. */
  warnings: RecipeWarning[];
  /** True when at least one collective mention was expanded pre-save. */
  repaired: boolean;
  /**
   * True when the AI linking pass ran inside finalize (whether it
   * succeeded or failed). #1078 allows ONE AI linking pass per import
   * save total: when this is set, the caller must NOT run the post-save
   * pass again — it reuses `proposal` below instead.
   */
  aiLinkPassRan: boolean;
  /** The proposal the finalize pass produced, or null when it did not run or failed. */
  proposal: IngredientLinkProposal | null;
};

/**
 * Run detection + repair over a candidate import input. `linkFn` is
 * injectable for tests; production uses the real AI linking pass.
 */
export const finalizeImportedRecipeInput = async (
  rawInput: RecipeInput,
  linkFn: LinkFn = linkIngredientsWithAi,
): Promise<FinalizedImportInput> => {
  // Option A (#1068, Stephen 2026-12-11): generate ingredient
  // references in the shared import path so the full warning set —
  // including unmentioned-ingredient — applies to imports.
  const linked = withDeterministicIngredientLinks(rawInput);
  const warnings = warningsForInput(linked);
  const hasCollective = warnings.some(
    warning => warning.kind === 'collective-mention',
  );
  // #1083: missing-step signals derivable from the linked input feed
  // the same pass — repair runs first inside it, before linking.
  // Synthetic instruction IDs (list index), matching the keys the
  // pass is called with below.
  const repairSignals = missingStepSignalsForRecipe(
    /* c8 ignore next -- linked ingredients all carry assigned ids (withDeterministicIngredientLinks) */
    linked.ingredients.map(({id, name}) => ({id: id ?? '', name})),
    linked.instructions.map((instruction, index) => ({
      id: String(index),
      body: instruction.body,
      ingredientReferences: instruction.ingredientReferences ?? [],
    })),
  );
  if (!hasCollective && repairSignals.length === 0) {
    return {input: linked, warnings, repaired: false, aiLinkPassRan: false, proposal: null};
  }
  // #1083 repair step 1 reparses the source URL (import_url imports):
  // the provenance detail carries it when recorded; the input's own
  // sourceUrl is the fallback (the form the save layer derives
  // provenance from).
  const sourceUrl =
    linked.provenance?.source === 'import_url' &&
    linked.provenance.detail &&
    /^https?:\/\//.test(linked.provenance.detail)
      ? linked.provenance.detail
      : linked.sourceUrl && /^https?:\/\//.test(linked.sourceUrl)
        ? linked.sourceUrl
        : null;
  try {
    // Synthetic instruction IDs (list index) — input instructions
    // carry no IDs yet; the linking pass only needs stable keys.
    const rawProposal = await linkFn(
      linked.ingredients.map(({id, name, kind}) => ({
        /* c8 ignore next -- linked ingredients all carry assigned ids (withDeterministicIngredientLinks) */
        id: id ?? '',
        name,
        kind,
      })),
      linked.instructions.map((instruction, index) => ({
        id: String(index),
        body: instruction.body,
        kind: instruction.kind,
      })),
      {
        provenanceSource: linked.provenance?.source ?? null,
        ...(repairSignals.length > 0 ? {repairSignals} : {}),
        ...(repairSignals.length > 0 && sourceUrl
          ? {reparseSource: () => reparseRecipeSource(sourceUrl)}
          : {}),
      },
    );
    // Normalize defensively: a partial proposal (e.g. a test double
    // that omits the collective/rewording arrays) must degrade to
    // "links only", never throw and lose the whole repair.
    const proposal: IngredientLinkProposal = {
      ...rawProposal,
      resolvedCollectives: Array.isArray(rawProposal.resolvedCollectives)
        ? rawProposal.resolvedCollectives
        : [],
      rewordedSteps: Array.isArray(rawProposal.rewordedSteps)
        ? rawProposal.rewordedSteps
        : [],
    };
    const ingredientOrder = new Map(
      linked.ingredients.map((ingredient, index) => [ingredient.id, index]),
    );
    const linksByIndex = new Map(
      proposal.links.map(link => [link.instructionId, link.ingredientIds]),
    );
    const rewordByIndex = new Map(
      proposal.rewordedSteps.map(step => [step.instructionId, step.text]),
    );
    let repaired = false;
    const instructions = linked.instructions.map((instruction, index) => {
      const key = String(index);
      const merged = [...(instruction.ingredientReferences ?? [])];
      for (const id of linksByIndex.get(key) ?? []) {
        if (ingredientOrder.has(id) && !merged.includes(id)) {
          merged.push(id);
        }
      }
      merged.sort(
        (a, b) => (ingredientOrder.get(a) ?? 0) - (ingredientOrder.get(b) ?? 0),
      );
      const rewordedText = rewordByIndex.get(key);
      if (rewordedText && rewordedText !== instruction.body) {
        repaired = true;
      }
      return {
        ...instruction,
        ingredientReferences: merged,
        ...(rewordedText ? {body: rewordedText} : {}),
      };
    });
    const repairedInput = {...linked, instructions};
    return {
      input: repairedInput,
      warnings: warningsForInput(repairedInput),
      repaired,
      aiLinkPassRan: true,
      proposal,
    };
  } catch (error) {
    serverLog('warn', 'Import warning repair failed; warnings surfaced unrepaired', {
      error: error instanceof Error ? error.message : String(error),
    });
    return {input: linked, warnings, repaired: false, aiLinkPassRan: true, proposal: null};
  }
};
