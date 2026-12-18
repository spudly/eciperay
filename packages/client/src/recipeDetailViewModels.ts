import type {
  Ingredient,
  IngredientNutrition,
  Instruction,
} from '@eciperay/types';

import {
  formatComponentReferenceLine,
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
  // 'recipe' component rows (#1063) cross with their servings-anchored
  // component line as the label and the component link carried
  // alongside; @spudly/ui 19's detail page has a recipe-row kind
  // (#1234), so the kind now crosses as 'recipe' at this boundary.
  kind: 'ingredient' | 'heading' | 'recipe';
  isOptional: boolean;
  isMissing: boolean;
  /**
   * Component reference (#1063 tranche 2): the referenced recipe's id
   * and its canonical href, present only on 'recipe' rows whose
   * component still resolves. A deleted component crosses with both
   * absent — its label already carries the unavailable marker, and no
   * link may point at a recipe that is gone. (@spudly/ui 19's
   * RecipeDetailPageIngredient carries these as optional strings,
   * never null.)
   */
  componentRecipeId?: string;
  componentHref?: string;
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

// A component row is never markable-missing (substitutions key off
// plain ingredients, not a component's contents).
const componentDetailIngredient = (
  ingredient: Ingredient,
  scaleFactor: number,
): RecipeDetailIngredientViewModel => {
  const componentRecipeId = ingredient.componentRecipeId ?? undefined;
  return {
    id: ingredient.id,
    label: formatComponentReferenceLine(ingredient, scaleFactor),
    kind: 'recipe' as const,
    isOptional: ingredient.isOptional,
    isMissing: false,
    ...(componentRecipeId === undefined ? {} : {componentRecipeId}),
    ...(componentRecipeId === undefined
      ? {}
      : {componentHref: `/recipes/${componentRecipeId}`}),
  };
};

/**
 * Per-ingredient nutrition suffix for a detail row (#1275): the
 * ingredient's per-serving calories and net carbs, on the same basis
 * as the recipe total. Not-counted ingredients render NO suffix at
 * all (Stephen's ruling, 2026-12-17 — no "not counted" text; the
 * aggregate partial-totals disclaimer in the nutrition panel is what
 * surfaces uncounted ingredients, and a not-counted row is never
 * shown as 0 either). Net carbs read as unknown when fiber is
 * unknown. The DS row carries only its label, so the suffix rides in
 * the label text. Per-serving values do not scale with the servings
 * control (quantity and serving count scale together).
 */
export const formatIngredientNutritionSuffix = (
  nutrition: IngredientNutrition,
): string => {
  if (!nutrition.counted) {
    return '';
  }
  const netCarbs =
    nutrition.netCarbsG === null
      ? 'net carbs unknown'
      : `${nutrition.netCarbsG}g net carbs`;
  return ` — ${nutrition.calories} cal · ${netCarbs}`;
};

const toRecipeDetailIngredient = (
  ingredient: Ingredient,
  scaleFactor: number,
  missingIds: ReadonlySet<string>,
  nutritionByIngredientId?: ReadonlyMap<string, IngredientNutrition>,
): RecipeDetailIngredientViewModel => {
  if (ingredient.kind === 'heading') {
    return {
      id: ingredient.id,
      label: ingredient.name,
      kind: ingredient.kind,
      isOptional: false,
      isMissing: false,
    };
  }
  if (ingredient.kind === 'recipe') {
    return componentDetailIngredient(ingredient, scaleFactor);
  }
  const nutrition = nutritionByIngredientId?.get(ingredient.id);
  return {
    id: ingredient.id,
    label:
      formatScaledIngredientLine(ingredient, scaleFactor) +
      (nutrition ? formatIngredientNutritionSuffix(nutrition) : ''),
    kind: 'ingredient' as const,
    isOptional: ingredient.isOptional,
    isMissing: missingIds.has(ingredient.id),
  };
};

/* eslint-disable @typescript-eslint/max-params -- positional view-model API consumed by the app/web/guest hosts; an options-object signature is a breaking change for a follow-up */
export const toRecipeDetailIngredients = (
  ingredients: Ingredient[],
  instructions: Instruction[],
  scaleFactor: number,
  missingIds: ReadonlySet<string>,
  perIngredient?: readonly IngredientNutrition[],
): RecipeDetailIngredientViewModel[] => {
  const nutritionByIngredientId = perIngredient
    ? new Map(perIngredient.map(entry => [entry.ingredientId, entry]))
    : undefined;
  return sortIngredientsByInstructionUse(ingredients, instructions).map(
    ingredient =>
      toRecipeDetailIngredient(
        ingredient,
        scaleFactor,
        missingIds,
        nutritionByIngredientId,
      ),
  );
};

/* eslint-enable @typescript-eslint/max-params -- end of the positional view-model API exemption above */