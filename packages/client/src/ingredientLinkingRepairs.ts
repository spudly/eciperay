import type {LinkRepairSignal} from './aiApi.js';
import {
  applyIngredientLinkProposal,
  formIngredientLinkId,
  ingredientRowIdForKey,
  type IngredientLinkProposal,
} from './ingredientLinking.js';
import type {FormIngredientRow, FormInstructionRow} from './recipeFormRows.js';
import {computeRecipeWarnings} from './recipeWarnings.js';

/**
 * Repair signals for the form's current rows (#1083): the editor's
 * deterministic warnings (missing-ingredient / missing-step) mapped
 * to the server pass's signal shape, keyed by the same IDs the
 * linking request sends (ingredient link IDs, instruction row keys).
 */
type FormWarning = ReturnType<typeof computeRecipeWarnings>[number];

const signalForWarning = (
  warning: FormWarning,
  instructions: FormInstructionRow[],
): LinkRepairSignal | null => {
  if (warning.kind === 'missing-ingredient') {
    const instruction = instructions[warning.stepNumber - 1];
    return {
      kind: 'missing-ingredient',
      ingredientName: warning.ingredientName,
      /* c8 ignore next -- stepNumber is minted from this same instruction list in computeRecipeWarnings, so the row is always present; the empty fallback is defensive only */
      ...(instruction ? {instructionId: instruction.key} : {}),
    };
  }
  if (warning.kind === 'missing-step') {
    return {
      kind: 'missing-step',
      preparationTerm: warning.preparationTerm,
      ...(warning.ingredientId ? {ingredientId: warning.ingredientId} : {}),
      ...(warning.ingredientName
        ? {ingredientName: warning.ingredientName}
        : {}),
      ...(warning.instructionId
        ? {instructionId: warning.instructionId}
        : {}),
    };
  }
  return null;
};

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
  return warnings.flatMap(warning => {
    const signal = signalForWarning(warning, instructions);
    return signal ? [signal] : [];
  });
};

type Repairs = NonNullable<IngredientLinkProposal['repairs']>;

const repairedIngredientRows = (
  ingredients: FormIngredientRow[],
  repairs: Repairs,
): FormIngredientRow[] => [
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

const repairedInstructionRows = (
  instructions: FormInstructionRow[],
  repairs: Repairs,
): FormInstructionRow[] => {
  const rows: FormInstructionRow[] = [...instructions];
  for (const repair of repairs.addedSteps) {
    const row: FormInstructionRow = {
      key: repair.id,
      stepNumber: rows.length + 1,
      body: repair.body,
      ingredientReferences: [],
    };
    const anchorIndex = repair.afterInstructionId
      ? rows.findIndex(row_ => row_.key === repair.afterInstructionId)
      : -1;
    if (anchorIndex >= 0) {
      rows.splice(anchorIndex + 1, 0, row);
    } else {
      rows.push(row);
    }
  }
  return rows;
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
  const nextIngredients = repairedIngredientRows(ingredients, repairs);
  const nextInstructions = repairedInstructionRows(instructions, repairs);
  return {
    ingredients: nextIngredients,
    instructions: applyIngredientLinkProposal(
      nextIngredients,
      nextInstructions,
      proposal,
    ),
  };
};
