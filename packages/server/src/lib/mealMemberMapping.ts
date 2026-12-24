import type {MealIngredientMember, MealRecipeMember} from '@eciperay/types';

import type {AccessibleRecipeRow} from './mealRecipeAccess.js';
import type {MealIngredientRow, MealRecipeRow} from './loadMealDetail.js';

/**
 * Parse a servings_to_eat value to the number the detail types declare (#541):
 * the column is numeric, which node-postgres returns as a string ("0", "0.5").
 * A missing value (pre-023 data shape) reads as eat = cook, matching the
 * migration's backfill — note a stored "0" is a real value (eats none), never a
 * fallback trigger.
 */
export const eatServings = (
  value: number | string | null | undefined,
  servingsToCook: number,
): number => (value === null || value === undefined
    ? servingsToCook
    : Number(value));

export const toIngredientMember = (row: MealIngredientRow): MealIngredientMember => ({
  name: row.name,
  quantity: row.quantity,
  unit: row.unit,
  sortOrder: row.sort_order,
  servingsToCook: row.servings,
  servingsToEat: eatServings(row.servings_to_eat, row.servings),
  satietyScore: row.satiety_score,
  nutritionStatus:
    (row.nutrition_status as MealIngredientMember['nutritionStatus']) ?? null,
  calories: row.calories,
  proteinG: row.protein_g,
  carbsG: row.carbs_g,
  fatG: row.fat_g,
  fiberG: row.fiber_g,
  sugarG: row.sugar_g,
  sodiumMg: row.sodium_mg,
  preparedWeightG: row.prepared_weight_g,
  containsAiEstimate: row.nutrition_has_ai_estimate ?? true,
  containsOffValues: row.nutrition_has_off ?? false,
});

export const toMember = (
  row: MealRecipeRow,
  recipe: AccessibleRecipeRow | null,
  accessLost: boolean,
): MealRecipeMember => ({
  recipeId: row.recipe_id,
  sortOrder: row.sort_order,
  servingsToCook: row.servings,
  servingsToEat: eatServings(row.servings_to_eat, row.servings),
  title: recipe?.title ?? 'Unavailable recipe',
  imageUrl: recipe?.image_url ?? null,
  recipeServings: recipe?.servings ?? row.servings,
  accessLost,
  satietyScore: accessLost ? null : (recipe?.satiety_score ?? null),
  nutritionStatus: accessLost
    ? null
    : ((recipe?.nutrition_status as MealRecipeMember['nutritionStatus']) ??
      null),
  calories: accessLost ? null : (recipe?.calories ?? null),
  proteinG: accessLost ? null : (recipe?.protein_g ?? null),
  carbsG: accessLost ? null : (recipe?.carbs_g ?? null),
  fatG: accessLost ? null : (recipe?.fat_g ?? null),
  fiberG: accessLost ? null : (recipe?.fiber_g ?? null),
  containsAiEstimate: accessLost
    ? false
    : (recipe?.nutrition_has_ai_estimate ?? true),
  containsOffValues: accessLost
    ? false
    : (recipe?.nutrition_has_off ?? false),
});
