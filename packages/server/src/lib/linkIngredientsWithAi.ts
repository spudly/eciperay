/**
 * AI ingredient → instruction linking pass (#643 tranche 2b).
 *
 * Layer 2 of the #643 linking design: the deterministic matcher
 * (tranche 2a) produces a baseline link map from explicit text mentions;
 * this pass asks Claude to complete it, catching collective and pronoun
 * references ("add the vegetables", "stir in the sauce") that text
 * matching cannot. The final proposal is the UNION of the matcher seed
 * and the validated AI output — an explicit mention the matcher found is
 * never dropped because the model omitted it.
 *
 * AI output is never trusted raw: instruction and ingredient IDs the
 * model returns that are not in the input are dropped, duplicates are
 * removed, and each step's ingredient IDs are re-ordered to
 * ingredient-list order. Instructions the model omits fall back to their
 * matcher seed. The result is a PROPOSAL only — stored links remain the
 * source of truth and are written only when the author accepts/saves
 * (the editor correction UI is a later tranche-2 slice).
 */

import {randomUUID} from 'node:crypto';

import Anthropic from '@anthropic-ai/sdk';

import {anthropic, HAIKU} from './anthropic.js';
import {
  matchInstructionIngredients,
  type MatchableIngredient,
  type MatchableInstruction,
} from './matchInstructionIngredients.js';
import {
  EMPTY_REPAIRS,
  applyRepairsToRecipe,
  combineRepairs,
  repairsCoverSignals,
  repairsFromReparse,
  validateAiRepairs,
  type AiRepairOutput,
  type RecipeRepairs,
  type RepairSignal,
  type ReparsedRecipe,
} from './repairRecipe.js';
import {
  AiIngredientLinksResponseSchema,
  AiRecipeRepairsResponseSchema,
  parseAiJson,
} from './schemas.js';
import {AiResponseParseError} from './validate.js';

/**
 * Output budget for the linking completion (#1077). The response must
 * enumerate every step with its full UUID ingredient IDs: each link
 * entry costs roughly 15 tokens of JSON scaffolding plus ~10 tokens
 * per 36-char UUID, so the old 2048-token budget held only ~150–200
 * ingredient links and truncated long recipes mid-JSON — a parse
 * failure the endpoint surfaced as a bare 502. 8192 tokens holds
 * ~600+ links, comfortably past any single recipe in the corpus,
 * while staying well under Haiku's output ceiling.
 */
export const LINK_INGREDIENTS_MAX_TOKENS = 8192;

/** Notice carried by a matcher-only fallback proposal (#1077). */
export const MATCHER_ONLY_LINKING_NOTICE =
  'AI linking was unavailable, so this proposal uses text matching only. Links from collective or pronoun references may be missing.';

/** Notice carried when repair failed and linking stays disabled (#1083/#1075). */
export const REPAIR_FAILED_NOTICE =
  'Repair of the missing ingredient or step failed, so linking stays disabled until the recipe data is complete.';

/** A collective reference the linking pass resolved (#1081 tranche 2). */
export type ResolvedCollective = {
  instructionId: string;
  /** The collective term as written, e.g. "vegetables". */
  term: string;
  /** The ingredient IDs the collective expanded to, in list order. */
  ingredientIds: string[];
};

/** A step text rewritten to name its collective's ingredients (#1081 final tranche). */
export type RewordedStep = {
  instructionId: string;
  /** The proposed replacement body for the step. */
  text: string;
};

export type IngredientLinkProposal = {
  /** Per instruction, in instruction order: the proposed ingredient IDs. */
  links: {instructionId: string; ingredientIds: string[]}[];
  /**
   * Collective references the AI pass reported resolving (#1081
   * tranche 2), validated against the merged links: unknown steps,
   * unknown ingredients, and expansions with fewer than two members
   * (not a collective) are dropped. Empty on a matcher-only fallback.
   */
  resolvedCollectives: ResolvedCollective[];
  /**
   * Proposed rewritten step texts (#1081 final tranche), validated
   * against `resolvedCollectives`: an entry survives only when its
   * step carries a resolved collective and its text is non-empty and
   * differs from the step's original body. A PROPOSAL only — callers
   * apply it on author acceptance (editor) or an admin action (DQ),
   * never silently. Empty on a matcher-only fallback, and always
   * empty for `original`-provenance recipes (Stephen, 2026-12-10:
   * an author's own words are never reworded).
   */
  rewordedSteps: RewordedStep[];
  /** Ingredient IDs no instruction references, in ingredient-list order. */
  unreferencedIngredientIds: string[];
  /**
   * How the proposal was produced (#1077): `ai` when the model pass
   * completed and was merged over the matcher seed, `matcher-only`
   * when the AI layer failed and the deterministic seed alone is the
   * proposal.
   */
  source: 'ai' | 'matcher-only';
  /** Human-readable fallback notice; present only on `matcher-only`. */
  notice?: string;
  /**
   * Repairs proposed FIRST in this pass (#1083): missing ingredients /
   * steps recovered by reparse or completed by AI, already merged into
   * the working recipe the links/rewordings above were computed on.
   * A proposal only — AI-authored additions are flagged `aiAdded`.
   */
  repairs?: RecipeRepairs;
  /**
   * True when repair signals fired but could not be fully repaired.
   * When a `missing-ingredient` signal was among them, linking stays
   * disabled (#1075): `links` is empty and `notice` explains why.
   */
  repairFailed?: boolean;
};

type AiLink = {instructionId: string; ingredientIds: string[]};

/**
 * Merge a validated AI link map with the deterministic matcher seed.
 * Pure — unit-tested without a model call.
 */
export function mergeAiIngredientLinks(
  ingredients: MatchableIngredient[],
  instructions: MatchableInstruction[],
  seed: Map<string, string[]>,
  aiLinks: AiLink[],
  aiCollectives: ResolvedCollective[] = [],
  aiRewordedSteps: RewordedStep[] = [],
): IngredientLinkProposal {
  const ingredientOrder = new Map(
    ingredients.map((ingredient, index) => [ingredient.id, index]),
  );
  const instructionIds = new Set(instructions.map((i) => i.id));
  const aiByInstruction = new Map<string, string[]>();
  for (const link of aiLinks) {
    if (!instructionIds.has(link.instructionId)) continue;
    aiByInstruction.set(link.instructionId, link.ingredientIds);
  }

  const referenced = new Set<string>();
  const links = instructions.map((instruction) => {
    const merged = new Set<string>(seed.get(instruction.id) ?? []);
    for (const id of aiByInstruction.get(instruction.id) ?? []) {
      if (ingredientOrder.has(id)) merged.add(id);
    }
    const ingredientIds = [...merged].sort(
      (a, b) => (ingredientOrder.get(a) ?? 0) - (ingredientOrder.get(b) ?? 0),
    );
    for (const id of ingredientIds) referenced.add(id);
    return {instructionId: instruction.id, ingredientIds};
  });

  // Validate the reported collective resolutions against the merged
  // links (#1081 tranche 2): a resolution counts only when its step
  // exists, its term is non-empty, and at least two of its ingredient
  // IDs actually landed in that step's merged links — the same
  // two-or-more signature the link-aware warning uses client-side.
  const linksByInstruction = new Map(
    links.map((link) => [link.instructionId, new Set(link.ingredientIds)]),
  );
  const seenCollectives = new Set<string>();
  const resolvedCollectives: ResolvedCollective[] = [];
  for (const collective of aiCollectives) {
    const term = collective.term.trim();
    const linked = linksByInstruction.get(collective.instructionId);
    if (!term || !linked) continue;
    const key = `${collective.instructionId}\0${term.toLowerCase()}`;
    if (seenCollectives.has(key)) continue;
    const ingredientIds = [...new Set(collective.ingredientIds)]
      .filter((id) => linked.has(id))
      .sort(
        (a, b) => (ingredientOrder.get(a) ?? 0) - (ingredientOrder.get(b) ?? 0),
      );
    if (ingredientIds.length < 2) continue;
    seenCollectives.add(key);
    resolvedCollectives.push({
      instructionId: collective.instructionId,
      term,
      ingredientIds,
    });
  }

  // Validate the proposed rewordings (#1081 final tranche): an entry
  // is kept only when its step has a validated resolved collective,
  // its text is non-empty, and it actually changes the step's text.
  // Anything else (unlinked step, mismatched step, blank, verbatim)
  // is dropped, never applied.
  const resolvedStepIds = new Set(
    resolvedCollectives.map((collective) => collective.instructionId),
  );
  const bodyByInstruction = new Map(
    instructions.map((instruction) => [instruction.id, instruction.body]),
  );
  const seenReworded = new Set<string>();
  const rewordedSteps: RewordedStep[] = [];
  for (const reworded of aiRewordedSteps) {
    const text = reworded.text.trim();
    if (!text || seenReworded.has(reworded.instructionId)) continue;
    if (!resolvedStepIds.has(reworded.instructionId)) continue;
    const original = bodyByInstruction.get(reworded.instructionId);
    if (original === undefined || text === original.trim()) continue;
    seenReworded.add(reworded.instructionId);
    rewordedSteps.push({instructionId: reworded.instructionId, text});
  }

  return {
    links,
    resolvedCollectives,
    rewordedSteps,
    unreferencedIngredientIds: ingredients
      .map((ingredient) => ingredient.id)
      .filter((id) => !referenced.has(id)),
    source: 'ai',
    repairs: EMPTY_REPAIRS,
  };
}

const buildPrompt = (
  ingredients: MatchableIngredient[],
  instructions: MatchableInstruction[],
  seed: Map<string, string[]>,
  allowRewording: boolean,
): string => {
  const ingredientLines = ingredients
    .map((ingredient) => `- id=${ingredient.id} name=${ingredient.name}`)
    .join('\n');
  const stepLines = instructions
    .map((instruction, index) => {
      /* c8 ignore next -- the only caller passes matchInstructionIngredients' map, which sets an entry for every instruction */
      const seeded = seed.get(instruction.id) ?? [];
      const seedText =
        seeded.length > 0 ? ` [already matched: ${seeded.join(', ')}]` : '';
      return `Step ${index + 1} id=${instruction.id}: ${instruction.body}${seedText}`;
    })
    .join('\n');
  return `Link each recipe step to the ingredients it uses.

Ingredients (use ONLY these ids):
${ingredientLines}

Steps:
${stepLines}

Rules:
- For every step, list the ids of ALL ingredients that step uses, including ingredients referred to collectively or by pronoun ("add the vegetables", "stir in the sauce", "drain them").
- An ingredient may be linked from several steps (prepared in one, used in another).
- Keep the already-matched ids for each step; add any the text matching missed.
- A step that uses no ingredient (preheat, boil water) gets an empty list.
- When a step refers to ingredients collectively ("the vegetables", "the spices", "the sauce") and you expand that reference into two or more ingredient ids, also report it in "resolvedCollectives" with the collective term exactly as written in the step and the ids it expanded to. Omit steps with no collective reference.${allowRewording ? `
- For every step reported in "resolvedCollectives", also add an entry to "rewordedSteps": the step's full text rewritten so the collective reference is replaced by the explicit ingredient names (e.g. "add the vegetables" becomes "add the carrots, onions, and bell peppers"), preserving every other action, quantity, temperature, and duration exactly. Omit "rewordedSteps" entries for steps with no resolved collective.` : `
- This recipe's text is the author's own original wording: do NOT rewrite any step text and return no "rewordedSteps" entries.`}
- Return ONLY JSON, no markdown: {"links": [{"instructionId": string, "ingredientIds": [string]}], "resolvedCollectives": [{"instructionId": string, "term": string, "ingredientIds": [string]}], "rewordedSteps": [{"instructionId": string, "text": string}]} covering every step id exactly once in "links".`;
};

export type LinkIngredientsOptions = {
  /**
   * The recipe's provenance source (#609), when the caller knows it.
   * `original` recipes NEVER receive rewordedSteps (Stephen,
   * 2026-12-10): the prompt forbids rewriting and any reworded
   * entries the model returns anyway are dropped server-side.
   * Linking itself is unaffected.
   */
  provenanceSource?: string | null;
  /**
   * Repairable gaps detected by the caller (#1083): missing
   * ingredients and/or missing steps. When present, the REPAIR step
   * runs first in the pass — reparse (via `reparseSource`), then AI
   * completion — and linking/rewording run on the completed data.
   */
  repairSignals?: RepairSignal[];
  /**
   * Reparse the recipe's source (imports only, #1083 step 1):
   * returns the re-extracted ingredient/step text, or null when the
   * source cannot be reparsed. Recovered data wins over AI completion.
   */
  reparseSource?: () => Promise<ReparsedRecipe | null>;
  /** ID factory for repaired rows (tests inject a deterministic one). */
  makeRepairId?: () => string;
};

const buildRepairPrompt = (
  ingredients: MatchableIngredient[],
  instructions: MatchableInstruction[],
  signals: RepairSignal[],
): string => {
  const ingredientLines = ingredients
    .map((ingredient) => `- ${ingredient.name}`)
    .join('\n');
  const stepLines = instructions
    .map(
      (instruction, index) =>
        `Step ${index + 1} id=${instruction.id}: ${instruction.body}`,
    )
    .join('\n');
  const missingLines = signals
    .map((signal) =>
      signal.kind === 'missing-ingredient'
        ? `- A step mentions "${signal.ingredientName}", which is not on the ingredient list.`
        : `- No step makes the ${signal.preparationTerm}${
            signal.ingredientName ? ` ("${signal.ingredientName}")` : ''
          }, but a step uses it.`,
    )
    .join('\n');
  return `Repair a recipe that is missing data.

Ingredients already listed:
${ingredientLines}

Steps already present:
${stepLines}

Missing data:
${missingLines}

Rules:
- Propose ONLY the missing side: for a missing ingredient, add it in "addedIngredients" with its name and a sensible quantityText (e.g. "3 cloves"); do NOT re-list ingredients already listed.
- For a missing step, add it in "addedSteps": the full text of the step that performs the missing preparation, referencing the listed ingredients it uses, with "afterInstructionId" set to the step it should follow (omit to append at the end).
- Do not change, repeat, or summarize any existing ingredient or step.
- Return ONLY JSON, no markdown: {"addedIngredients": [{"name": string, "quantityText": string}], "addedSteps": [{"body": string, "afterInstructionId": string}]}`;
};

const requestAiRepairs = async (
  ingredients: MatchableIngredient[],
  instructions: MatchableInstruction[],
  signals: RepairSignal[],
): Promise<AiRepairOutput> => {
  const response = await anthropic.messages.create({
    model: HAIKU,
    max_tokens: LINK_INGREDIENTS_MAX_TOKENS,
    messages: [
      {role: 'user', content: buildRepairPrompt(ingredients, instructions, signals)},
    ],
  });
  const content = response.content[0];
  if (content?.type !== 'text') {
    throw new Error('Unexpected Claude response');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AiResponseParseError(
      new Error('AI repair response truncated at max_tokens'),
    );
  }
  return parseAiJson(AiRecipeRepairsResponseSchema, content.text);
};

export const linkIngredientsWithAi = async (
  allIngredients: MatchableIngredient[],
  allInstructions: MatchableInstruction[],
  options: LinkIngredientsOptions = {},
): Promise<IngredientLinkProposal> => {
  const allowRewording = options.provenanceSource !== 'original';
  // Heading rows (#896) are not linkable: filter them out before the
  // matcher seed, the prompt, and the merged proposal.
  const baseIngredients = allIngredients.filter(
    ingredient => ingredient.kind !== 'heading',
  );
  const baseInstructions = allInstructions.filter(
    instruction => instruction.kind !== 'heading',
  );

  // REPAIR FIRST (#1083): when the caller detected missing ingredients
  // or missing steps, repair runs before linking/rewording so both
  // operate on completed data — reparse first (true source data wins),
  // then AI completion for whatever the reparse did not recover.
  let repairs: RecipeRepairs = EMPTY_REPAIRS;
  let repairFailed = false;
  let ingredients = baseIngredients;
  let instructions = baseInstructions;
  const signals = options.repairSignals ?? [];
  if (signals.length > 0) {
    const makeRepairId = options.makeRepairId ?? randomUUID;
    let remaining = signals;
    if (options.reparseSource) {
      const reparsed = await options.reparseSource().catch(() => null);
      if (reparsed) {
        const fromReparse = repairsFromReparse(
          remaining,
          reparsed,
          baseIngredients,
          baseInstructions,
          makeRepairId,
        );
        repairs = combineRepairs(repairs, fromReparse.repairs);
        remaining = fromReparse.remaining;
      }
    }
    if (remaining.length > 0) {
      const aiOutput = await requestAiRepairs(
        baseIngredients,
        baseInstructions,
        remaining,
      ).catch(() => null);
      if (aiOutput) {
        repairs = combineRepairs(
          repairs,
          validateAiRepairs(
            aiOutput,
            // AI repairs must not duplicate reparsed additions either.
            [
              ...baseIngredients,
              ...repairs.addedIngredients.map(ingredient => ({
                id: ingredient.id,
                name: ingredient.name,
              })),
            ],
            baseInstructions,
            makeRepairId,
          ),
        );
      }
    }
    if (!repairsCoverSignals(signals, repairs)) {
      repairFailed = true;
      if (signals.some(signal => signal.kind === 'missing-ingredient')) {
        // #1075 stands: linking broken data is wrong. The pass reports
        // the repair failure and linking stays disabled — no links.
        return {
          links: [],
          resolvedCollectives: [],
          rewordedSteps: [],
          unreferencedIngredientIds: baseIngredients.map(
            ingredient => ingredient.id,
          ),
          source: 'matcher-only',
          notice: REPAIR_FAILED_NOTICE,
          repairs,
          repairFailed: true,
        };
      }
      // Missing-step-only failure: proceed on the (partially repaired)
      // data, flagged — the #1075 disable covers missing ingredients.
    }
    const applied = applyRepairsToRecipe(
      baseIngredients,
      baseInstructions,
      repairs,
    );
    ingredients = applied.ingredients;
    instructions = applied.instructions;
  }
  const seed = matchInstructionIngredients(ingredients, instructions);
  try {
    const response = await anthropic.messages.create({
      model: HAIKU,
      max_tokens: LINK_INGREDIENTS_MAX_TOKENS,
      messages: [
        {
          role: 'user',
          content: buildPrompt(
            ingredients,
            instructions,
            seed.referencesByInstructionId,
            allowRewording,
          ),
        },
      ],
    });
    const content = response.content[0];
    if (content?.type !== 'text') {
      throw new Error('Unexpected Claude response');
    }
    // A max_tokens stop means the JSON is truncated by construction:
    // route it through the same parse-failure fallback instead of
    // handing parseAiJson a body that can never validate (#1077).
    if (response.stop_reason === 'max_tokens') {
      throw new AiResponseParseError(
        new Error('AI linking response truncated at max_tokens'),
      );
    }
    const parsed = parseAiJson(AiIngredientLinksResponseSchema, content.text);
    return {
      ...mergeAiIngredientLinks(
        ingredients,
        instructions,
        seed.referencesByInstructionId,
        parsed.links,
        parsed.resolvedCollectives ?? [],
        // Provenance guard (#1081): an `original` recipe's rewordings
        // are dropped here even if the model returned them anyway.
        allowRewording ? (parsed.rewordedSteps ?? []) : [],
      ),
      repairs,
      ...(repairFailed ? {repairFailed: true} : {}),
    };
  } catch (error) {
    // AI-layer failures only (#1077): an upstream Anthropic error
    // (429/529/5xx/connection, after the SDK's retries), an
    // unparseable or truncated response, or a non-text response.
    // The deterministic matcher seed is already computed, so the
    // caller still gets a usable proposal — flagged matcher-only
    // with a visible notice — instead of a bare 502 that throws the
    // seed away. Anything else is a genuine non-AI failure and
    // propagates unchanged.
    const isAiLayerFailure =
      error instanceof Anthropic.APIError ||
      error instanceof AiResponseParseError ||
      (error instanceof Error && error.message === 'Unexpected Claude response');
    if (!isAiLayerFailure) {
      throw error;
    }
    return {
      ...mergeAiIngredientLinks(
        ingredients,
        instructions,
        seed.referencesByInstructionId,
        [],
      ),
      source: 'matcher-only',
      notice: MATCHER_ONLY_LINKING_NOTICE,
      repairs,
      ...(repairFailed ? {repairFailed: true} : {}),
    };
  }
};
