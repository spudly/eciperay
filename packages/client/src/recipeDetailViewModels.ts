import type {Ingredient, Instruction} from '@eciperay/types';

import {
  formatScaledIngredientLine,
  sortIngredientsByInstructionUse,
} from './recipeScaling.js';

/**
 * Recipe detail page view-models (#896 tranche 3): the mapping every
 * detail host (app, web owner, web guest) applies to cross the model's
 * instruction / ingredient rows into the DS RecipeDetailPage props.
 *
 * Heading rows ride through with their `kind`: an instruction heading
 * carries its section text in `body` (the DS renders it above the run
 * of steps it opens, with continuous step numbering that never counts
 * headings), and an ingredient heading carries its group text in
 * `name`, which becomes the row's `label` verbatim — headings are
 * never scaled, never optional, and never markable as missing. A
 * step's `title` (HowToStep.name) rides through as the step title.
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
  kind: Ingredient['kind'];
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
            kind: ingredient.kind,
            isOptional: ingredient.isOptional,
            isMissing: missingIds.has(ingredient.id),
          },
  );
