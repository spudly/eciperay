import type {
  IngredientInput,
  InstructionInput,
  RecipeVersionDetail,
} from '@eciperay/types';

import {normalizeRecipeTips} from './recipeTips.js';

const normalizeIngredient = (ingredient: IngredientInput) =>
  [
    ingredient.name,
    ingredient.quantity ?? null,
    ingredient.unit ?? null,
    ingredient.notes ?? null,
    ingredient.isOptional,
  ].join('|');

const normalizeInstruction = (instruction: InstructionInput) =>
  `${instruction.stepNumber}:${instruction.body}:${(instruction.ingredientReferences ?? []).join(',')}`;

const serializeIngredients = (
  ingredients: IngredientInput[] | RecipeVersionDetail['ingredients'],
) =>
  [...ingredients]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(ingredient => normalizeIngredient(ingredient))
    .join(';');

const serializeInstructions = (
  instructions: InstructionInput[] | RecipeVersionDetail['instructions'],
) =>
  [...instructions]
    .sort((a, b) => a.stepNumber - b.stepNumber)
    .map(instruction => normalizeInstruction(instruction))
    .join(';');

export const recipeContentUnchanged = (
  version: Pick<
    RecipeVersionDetail,
    'ingredients' | 'instructions' | 'tips'
  >,
  input: {
    ingredients: IngredientInput[];
    instructions: InstructionInput[];
    tips?: string[];
  },
): boolean =>
  serializeIngredients(version.ingredients) ===
    serializeIngredients(input.ingredients) &&
  serializeInstructions(version.instructions) ===
    serializeInstructions(input.instructions) &&
  // Tips are content too (#1106): an omitted tips list leaves the
  // stored tips unchanged (the updateVersion semantics), while a
  // provided list must match the stored one, normalized the same
  // way saves normalize it (trimmed, blanks dropped).
  (input.tips === undefined ||
    JSON.stringify(normalizeRecipeTips(version.tips)) ===
      JSON.stringify(normalizeRecipeTips(input.tips)));
