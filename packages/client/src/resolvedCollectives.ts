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
  /**
   * The proposed rewritten step text naming the ingredients
   * explicitly (#1081 final tranche), when the pass proposed one
   * for this step. Display-only here; acceptance happens through
   * applying the linking proposal.
   */
  rewordedText?: string;
};

/** A proposed step rewording from the linking pass (#1081 final tranche). */
export type RewordedStepProposal = {instructionId: string; text: string};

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
  rewordedTextByInstruction: Map<string, string>,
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
  const rewordedText = rewordedTextByInstruction.get(collective.instructionId);
  return {
    instructionId: collective.instructionId,
    term,
    stepNumber,
    ingredientNames,
    ...(rewordedText ? {rewordedText} : {}),
  };
};

/**
 * Turn a proposal's resolved collectives into display rows for the
 * editor surfaces (#1081 tranche 2b): each gains its step's 1-based
 * number and the NAMES its ingredients expanded to, so the author
 * sees what a collective ("the vegetables") resolved to. Callers
 * pass step rows only (headings excluded), in display order.
 * Resolutions whose step is gone, term is blank, or that resolve
 * to fewer than two named ingredients are dropped.
 */
export const resolvedCollectiveDisplays = (
  ingredients: FormIngredientRow[],
  instructions: FormInstructionRow[],
  resolvedCollectives: readonly ResolvedCollectiveLink[] = [],
  rewordedSteps: readonly RewordedStepProposal[] = [],
): ResolvedCollectiveDisplay[] => {
  const stepNumberByKey = new Map(
    instructions.map((instruction, index) => [instruction.key, index + 1]),
  );
  const rewordedTextByInstruction = new Map(
    rewordedSteps.map(step => [step.instructionId, step.text]),
  );
  return resolvedCollectives
    .map(collective =>
      toCollectiveDisplay(
        ingredients,
        stepNumberByKey,
        collective,
        rewordedTextByInstruction,
      ),
    )
    .filter((display): display is ResolvedCollectiveDisplay => display !== undefined);
};

/** The proposed rewording line for a display row, when one was proposed. */
export const formatRewordedStepDisplay = (
  display: ResolvedCollectiveDisplay,
): string | undefined =>
  display.rewordedText
    ? `Step ${display.stepNumber} reworded: ${display.rewordedText}`
    : undefined;

/** One display row as a single line: `Step 2: "vegetables" → Carrots, Onions`. */
export const formatResolvedCollectiveDisplay = (
  display: ResolvedCollectiveDisplay,
): string =>
  `Step ${display.stepNumber}: "${display.term}" → ${display.ingredientNames.join(', ')}`;
