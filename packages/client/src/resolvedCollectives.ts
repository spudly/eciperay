import {formIngredientLinkId, type ResolvedCollectiveLink} from './ingredientLinking.js';
import type {FormIngredientRow, FormInstructionRow} from './recipeFormRows.js';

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

/** The trimmed names a collective's ingredient IDs resolve to, in order. */
const collectiveIngredientNames = (
  ingredients: FormIngredientRow[],
  ingredientIds: readonly string[],
): string[] =>
  ingredientIds
    .map(
      id =>
        ingredients.find(
          ingredient => formIngredientLinkId(ingredient) === id,
        )?.name.trim(),
    )
    .filter((name): name is string => name !== undefined && name.length > 0);

/** One collective as a display row, or undefined when it is not displayable. */
const toCollectiveDisplay = (
  ingredients: FormIngredientRow[],
  stepNumberByKey: Map<string, number>,
  collective: ResolvedCollectiveLink,
): ResolvedCollectiveDisplay | undefined => {
  const stepNumber = stepNumberByKey.get(collective.instructionId);
  const term = collective.term.trim();
  const ingredientNames = collectiveIngredientNames(
    ingredients,
    collective.ingredientIds,
  );
  if (stepNumber === undefined || !term || ingredientNames.length < 2) {
    return undefined;
  }
  return {instructionId: collective.instructionId, term, stepNumber, ingredientNames};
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
 * ingredients are dropped.
 */
export const resolvedCollectiveDisplays = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
  resolvedCollectives: readonly ResolvedCollectiveLink[] = [],
): ResolvedCollectiveDisplay[] => {
  const stepNumberByKey = new Map(
    instructions.map((instruction, index) => [instruction.key, index + 1]),
  );
  return resolvedCollectives
    .map(collective => toCollectiveDisplay(ingredients, stepNumberByKey, collective))
    .filter((display): display is ResolvedCollectiveDisplay => display !== undefined);
};

/** One display row as a single line: `Step 2: "vegetables" → Carrots, Onions`. */
export const formatResolvedCollectiveDisplay = (
  display: ResolvedCollectiveDisplay,
): string =>
  `Step ${display.stepNumber}: "${display.term}" → ${display.ingredientNames.join(', ')}`;
