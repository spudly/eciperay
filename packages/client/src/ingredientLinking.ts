import type {FormIngredientRow, FormInstructionRow} from './recipeFormRows.js';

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

/** One resolved collective, ready to display (#1081 tranche 2b). */
export type ResolvedCollectiveDisplay = {
  instructionId: string;
  /** The collective term as written, e.g. "vegetables". */
  term: string;
  /** 1-based position of the step among the step rows passed in. */
  stepNumber: number;
  /** Names of the ingredients the collective expanded to, in list order. */
  ingredientNames: string[];
};

/**
 * Turn a proposal's resolved collectives into display rows for the
 * editor surfaces (#1081 tranche 2b): each resolution gains its
 * step's 1-based number and the NAMES of the ingredients it expanded
 * to, so the author can see exactly what a collective ("the
 * vegetables") was resolved to. Callers pass the step rows only
 * (heading rows excluded), in display order, so `stepNumber` matches
 * the step numbering the form shows. Resolutions whose step is gone,
 * whose term is blank, or that resolve to fewer than two named
 * ingredients (not a collective) are dropped.
 */
export const resolvedCollectiveDisplays = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
  resolvedCollectives: readonly ResolvedCollectiveLink[] = [],
): ResolvedCollectiveDisplay[] => {
  const stepNumberByKey = new Map(
    instructions.map((instruction, index) => [instruction.key, index + 1]),
  );
  const displays: ResolvedCollectiveDisplay[] = [];
  for (const collective of resolvedCollectives) {
    const stepNumber = stepNumberByKey.get(collective.instructionId);
    const term = collective.term.trim();
    if (stepNumber === undefined || !term) {
      continue;
    }
    const ingredientNames = collective.ingredientIds
      .map(
        id =>
          ingredients.find(
            ingredient => formIngredientLinkId(ingredient) === id,
          )?.name,
      )
      .map(name => name?.trim())
      .filter((name): name is string => Boolean(name));
    if (ingredientNames.length < 2) {
      continue;
    }
    displays.push({
      instructionId: collective.instructionId,
      term,
      stepNumber,
      ingredientNames,
    });
  }
  return displays;
};

/** One display row as a single line: `Step 2: "vegetables" → Carrots, Onions`. */
export const formatResolvedCollectiveDisplay = (
  display: ResolvedCollectiveDisplay,
): string =>
  `Step ${display.stepNumber}: "${display.term}" → ${display.ingredientNames.join(', ')}`;

export type IngredientLinkProposal = {
  links: {instructionId: string; ingredientIds: string[]}[];
  unreferencedIngredientIds: string[];
  /**
   * Collective resolutions reported by the server pass (#1081
   * tranche 2). Optional: matcher-only proposals and older server
   * shapes omit it. Display-only — applying a proposal uses `links`.
   */
  resolvedCollectives?: ResolvedCollectiveLink[];
};

/**
 * Apply an AI linking proposal (tranche 2b endpoint) to the form's
 * instruction rows. The endpoint is keyed by the IDs the host sent —
 * the form sends instruction row keys and ingredient link IDs — so
 * the proposal maps straight back onto rows. Unknown IDs are dropped
 * and each step's references are re-ordered to ingredient-list order;
 * steps the proposal omits keep their current references.
 */
export const applyIngredientLinkProposal = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
  proposal: IngredientLinkProposal,
): FormInstructionRow[] => {
  const byInstructionKey = new Map(
    proposal.links.map(link => [link.instructionId, link.ingredientIds]),
  );
  return instructions.map(instruction => {
    const proposed = byInstructionKey.get(instruction.key);
    if (!proposed) {
      return instruction;
    }
    return {
      ...instruction,
      ingredientReferences: orderedIngredientReferences(ingredients, proposed),
    };
  });
};
