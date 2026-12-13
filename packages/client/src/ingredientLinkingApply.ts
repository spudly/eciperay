import {
  orderedIngredientReferences,
  type IngredientLinkProposal,
} from './ingredientLinking.js';
import type {FormIngredientRow, FormInstructionRow} from './recipeFormRows.js';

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
