import type {LinkRepairs, LinkRepairSignal} from './aiApi.js';
import type {FormIngredientRow, FormInstructionRow} from './recipeFormRows.js';
import {computeRecipeWarnings} from './recipeWarnings.js';

/**
 * Editor ingredient/instruction linking (#643 tranche 2c). Stored links
 * live on each instruction as `ingredientReferences` (ordered ingredient
 * IDs that step uses). In the form, a link ID is the persisted `id`, or
 * for a new row its row key stamped as `id` (see ingredientRowIdForKey),
 * so references resolve to rows inserted in the same save transaction.
 */
export const formIngredientLinkId = (
  ingredient: Pick<FormIngredientRow, 'id' | 'key'>,
): string => ingredient.id ?? ingredient.key;

const UUID_LIKE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The ID a host should stamp on a newly created ingredient row: its
 * row key, when the key is a UUID (createFormRowKey mints UUIDs in
 * real runtimes). Stamping it means instruction references pointing
 * at the key resolve to the row inserted in the same save
 * transaction. Non-UUID fallback keys (environments without
 * crypto.randomUUID) yield undefined — the ingredients.id column is
 * a UUID, so a fallback key must never be sent as an ID.
 */
export const ingredientRowIdForKey = (key: string): string | undefined =>
  UUID_LIKE.test(key) ? key : undefined;

/** The ingredients a step references, in ingredient-list order. */
export const orderedIngredientReferences = (
  ingredients: FormIngredientRow[],
  references: readonly string[],
): string[] => {
  const wanted = new Set(references);
  return ingredients
    .map(ingredient => formIngredientLinkId(ingredient))
    .filter(id => wanted.has(id));
};

/**
 * Toggle one ingredient's link on a step. The result is re-ordered to
 * ingredient-list order, matching the stored-links contract (and the
 * AI pass's merge behavior in tranche 2b).
 */
export const toggleIngredientReference = (
  ingredients: FormIngredientRow[],
  references: readonly string[] | undefined,
  ingredientId: string,
): string[] => {
  const current = new Set(references ?? []);
  if (current.has(ingredientId)) {
    current.delete(ingredientId);
  } else {
    current.add(ingredientId);
  }
  return orderedIngredientReferences(ingredients, [...current]);
};

/**
 * The form's ingredient rows in auto-sort order (#643 amendment): order
 * of first use across instruction rows (ties keep list order), with
 * unreferenced rows after referenced ones, mirroring
 * sortIngredientsByInstructionUse. The form displays and saves rows in
 * this order (sortOrder re-stamped on save), replacing drag-and-drop.
 */
const firstUseStepMap = (
  instructions: FormInstructionRow[],
): Map<string, number> => {
  const firstUseStep = new Map<string, number>();
  for (const [stepIndex, instruction] of instructions.entries()) {
    for (const id of instruction.ingredientReferences ?? []) {
      if (!firstUseStep.has(id)) {
        firstUseStep.set(id, stepIndex);
      }
    }
  }
  return firstUseStep;
};

export const sortFormIngredientsByInstructionUse = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
): FormIngredientRow[] => {
  // Grouped lists (#896): heading rows pin their groups in place, so
  // a use-order sort would tear groups apart — the canonical order
  // IS the grouped order and wins whenever any heading row is
  // present (mirrors sortIngredientsByInstructionUse).
  if (ingredients.some(ingredient => ingredient.kind === 'heading')) {
    return ingredients;
  }
  const firstUseStep = firstUseStepMap(instructions);
  if (firstUseStep.size === 0) {
    return ingredients;
  }
  return ingredients
    .map((ingredient, index) => ({ingredient, index}))
    .sort((a, b) => {
      const stepA =
        firstUseStep.get(formIngredientLinkId(a.ingredient)) ??
        Number.POSITIVE_INFINITY;
      const stepB =
        firstUseStep.get(formIngredientLinkId(b.ingredient)) ??
        Number.POSITIVE_INFINITY;
      return stepA - stepB || a.index - b.index;
    })
    .map(entry => entry.ingredient);
};

/** Set one instruction row's references (by row key); other rows pass through. */
export const withInstructionReferences = (
  instructions: FormInstructionRow[],
  instructionKey: string,
  references: string[],
): FormInstructionRow[] =>
  instructions.map(instruction =>
    instruction.key === instructionKey
      ? {...instruction, ingredientReferences: references}
      : instruction,
  );

/** Drop a removed ingredient's ID from every step's references. */
export const withoutIngredientReference = (
  instructions: FormInstructionRow[],
  ingredientId: string,
): FormInstructionRow[] =>
  instructions.map(instruction =>
    instruction.ingredientReferences?.includes(ingredientId)
      ? {
          ...instruction,
          ingredientReferences: instruction.ingredientReferences.filter(
            id => id !== ingredientId,
          ),
        }
      : instruction,
  );

/**
 * Ingredients with a name that no step references — the editor's
 * soft warning set (the approved #643 plan: warn, never block save).
 * Unnamed rows are drafts, not warnings.
 */
export const unreferencedFormIngredients = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
): FormIngredientRow[] => {
  const referenced = new Set(
    instructions.flatMap(instruction => instruction.ingredientReferences ?? []),
  );
  return ingredients.filter(
    ingredient =>
      ingredient.kind !== 'heading' &&
      ingredient.name.trim().length > 0 &&
      !referenced.has(formIngredientLinkId(ingredient)),
  );
};

/** A collective reference the AI linking pass resolved (#1081 tranche 2). */
export type ResolvedCollectiveLink = {
  instructionId: string;
  /** The collective term as written, e.g. "vegetables". */
  term: string;
  /** The ingredient IDs the collective expanded to, in list order. */
  ingredientIds: string[];
};

export type IngredientLinkProposal = {
  links: {instructionId: string; ingredientIds: string[]}[];
  unreferencedIngredientIds: string[];
  /**
   * Collective resolutions reported by the server pass (#1081
   * tranche 2). Optional: matcher-only proposals and older server
   * shapes omit it. Display-only — applying a proposal uses `links`.
   */
  resolvedCollectives?: ResolvedCollectiveLink[];
  /**
   * Proposed rewritten step texts (#1081 final tranche), keyed by
   * the same instruction IDs as `links`. Applying the proposal is
   * the author's acceptance step: an accepted rewording replaces
   * the step's body in form state and persists on the normal save.
   */
  rewordedSteps?: {instructionId: string; text: string}[];
  /**
   * Repairs proposed first in the pass (#1083). Applying the proposal
   * (author acceptance) adds these rows to the form — AI-authored
   * additions are flagged in the proposal so the editor can surface
   * them; reparsed additions are recovered source data.
   */
  repairs?: LinkRepairs;
  repairFailed?: boolean;
};

/**
 * Repair signals for the form's current rows (#1083): the editor's
 * deterministic warnings (missing-ingredient / missing-step) mapped
 * to the server pass's signal shape, keyed by the same IDs the
 * linking request sends (ingredient link IDs, instruction row keys).
 */
export const repairSignalsFromFormRows = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
): LinkRepairSignal[] => {
  const warnings = computeRecipeWarnings({
    ingredients: ingredients.map(ingredient => ({
      id: formIngredientLinkId(ingredient),
      name: ingredient.name,
    })),
    instructions: instructions.map((instruction, index) => ({
      id: instruction.key,
      body: instruction.body,
      stepNumber: index + 1,
      ingredientReferences: instruction.ingredientReferences ?? [],
    })),
  } as Parameters<typeof computeRecipeWarnings>[0]);
  const signals: LinkRepairSignal[] = [];
  for (const warning of warnings) {
    if (warning.kind === 'missing-ingredient') {
      const instruction = instructions[warning.stepNumber - 1];
      signals.push({
        kind: 'missing-ingredient',
        ingredientName: warning.ingredientName,
        ...(instruction ? {instructionId: instruction.key} : {}),
      });
    } else if (warning.kind === 'missing-step') {
      signals.push({
        kind: 'missing-step',
        preparationTerm: warning.preparationTerm,
        ...(warning.ingredientId
          ? {ingredientId: warning.ingredientId}
          : {}),
        ...(warning.ingredientName
          ? {ingredientName: warning.ingredientName}
          : {}),
        ...(warning.instructionId
          ? {instructionId: warning.instructionId}
          : {}),
      });
    }
  }
  return signals;
};

/**
 * Apply a linking proposal WITH its repairs (#1083): repaired
 * ingredient/step rows are added to the form first (their proposal
 * IDs become the row keys, and a UUID repair ID also stamps the
 * ingredient row's `id` so its links resolve on save), then the
 * proposal's links/rewordings apply over the expanded rows. The
 * author accepts the whole proposal at once, like linking/rewording.
 */
export const applyLinkProposalWithRepairs = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
  proposal: IngredientLinkProposal,
): {ingredients: FormIngredientRow[]; instructions: FormInstructionRow[]} => {
  const repairs = proposal.repairs;
  if (
    !repairs ||
    (repairs.addedIngredients.length === 0 && repairs.addedSteps.length === 0)
  ) {
    return {
      ingredients,
      instructions: applyIngredientLinkProposal(
        ingredients,
        instructions,
        proposal,
      ),
    };
  }
  const nextIngredients: FormIngredientRow[] = [
    ...ingredients,
    ...repairs.addedIngredients.map((repair, index) => ({
      key: repair.id,
      ...(ingredientRowIdForKey(repair.id)
        ? {id: ingredientRowIdForKey(repair.id)}
        : {}),
      sortOrder: ingredients.length + index,
      name: repair.name,
      quantity: null,
      unit: null,
      // The AI's sensible quantity (or reparsed text) rides in notes:
      // the form's quantity/unit fields are numeric and stay for the
      // author to fill from it.
      notes: repair.quantityText ?? null,
      isOptional: false,
    })),
  ];
  const nextInstructions: FormInstructionRow[] = [...instructions];
  for (const repair of repairs.addedSteps) {
    const row: FormInstructionRow = {
      key: repair.id,
      stepNumber: nextInstructions.length + 1,
      body: repair.body,
      ingredientReferences: [],
    };
    const anchorIndex = repair.afterInstructionId
      ? nextInstructions.findIndex(
          instruction => instruction.key === repair.afterInstructionId,
        )
      : -1;
    if (anchorIndex >= 0) {
      nextInstructions.splice(anchorIndex + 1, 0, row);
    } else {
      nextInstructions.push(row);
    }
  }
  return {
    ingredients: nextIngredients,
    instructions: applyIngredientLinkProposal(
      nextIngredients,
      nextInstructions,
      proposal,
    ),
  };
};

/**
 * Apply an AI linking proposal (tranche 2b endpoint) to the form's
 * instruction rows. The endpoint is keyed by the IDs the host sent —
 * the form sends instruction row keys and ingredient link IDs — so
 * the proposal maps straight back onto rows. Unknown IDs are dropped
 * and each step's references are re-ordered to ingredient-list order;
 * steps the proposal omits keep their current references.
 */
const applyProposalToInstruction = (
  ingredients: FormIngredientRow[],
  instruction: FormInstructionRow,
  proposed: string[] | undefined,
  reworded: string | undefined,
): FormInstructionRow => {
  if (!proposed && reworded === undefined) return instruction;
  return {
    ...instruction,
    ...(proposed
      ? {ingredientReferences: orderedIngredientReferences(ingredients, proposed)}
      : {}),
    // #1081: accepting the proposal also accepts its rewordings (never
    // silently — only on the author's explicit acceptance in the editor).
    ...(reworded === undefined ? {} : {body: reworded}),
  };
};

export const applyIngredientLinkProposal = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
  proposal: IngredientLinkProposal,
): FormInstructionRow[] => {
  const byInstructionKey = new Map(
    proposal.links.map(link => [link.instructionId, link.ingredientIds]),
  );
  const rewordedByInstructionKey = new Map(
    (proposal.rewordedSteps ?? []).map(step => [step.instructionId, step.text]));
  return instructions.map(instruction =>
    applyProposalToInstruction(
      ingredients,
      instruction,
      byInstructionKey.get(instruction.key),
      rewordedByInstructionKey.get(instruction.key),
    ),
  );
};
