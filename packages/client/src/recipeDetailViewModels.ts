import type {Ingredient, Instruction} from '@eciperay/types';

import {
  formatScaledIngredientLine,
  sortIngredientsByInstructionUse,
} from './recipeScaling.js';

/**
 * Recipe detail view-models (#896 tranche 3): mapping every detail host
 * applies to cross instruction/ingredient rows into DS props. Heading
 * rows ride through with `kind`: instruction headings carry section text
 * in `body`, ingredient headings carry group text in `name` (the row's
 * `label`); headings are never scaled/optional/missing. A step's `title`
 * rides through as the step title.
 */
export type RecipeDetailInstructionViewModel = {
  id: string;
  stepNumber: number;
  body: string;
  kind: Instruction['kind'];
  title: string | null;
};

export type RecipeDetailIngredientViewModel = {
  id: string;
  label: string;
  // The DS detail page renders only ingredient/heading rows (#1081);
  // 'recipe' component rows (#1063) cross as plain ingredient rows
  // until a later tranche gives them their own rendering.
  kind: 'ingredient' | 'heading';
  isOptional: boolean;
  isMissing: boolean;
};

export const toRecipeDetailInstructions = (
  instructions: Instruction[],
): RecipeDetailInstructionViewModel[] =>
  instructions.map(instruction => ({
    id: instruction.id,
    stepNumber: instruction.stepNumber,
    body: instruction.body,
    kind: instruction.kind,
    title: instruction.title,
  }));

export const toRecipeDetailIngredients = (
  ingredients: Ingredient[],
  instructions: Instruction[],
  scaleFactor: number,
  missingIds: ReadonlySet<string>,
): RecipeDetailIngredientViewModel[] =>
  sortIngredientsByInstructionUse(ingredients, instructions).map(
    ingredient =>
      ingredient.kind === 'heading'
        ? {
            id: ingredient.id,
            label: ingredient.name,
            kind: ingredient.kind,
            isOptional: false,
            isMissing: false,
          }
        : {
            id: ingredient.id,
            label: formatScaledIngredientLine(ingredient, scaleFactor),
            kind: 'ingredient' as const,
            isOptional: ingredient.isOptional,
            isMissing: missingIds.has(ingredient.id),
          },
  );
