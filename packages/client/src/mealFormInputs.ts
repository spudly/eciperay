import type {
  MealIngredientInput,
  MealInput,
  MealPlanInput,
} from '@eciperay/types';

import type {MealFormIngredient} from './mealUiHelpers.js';

const parseFormIngredient = (
  formIngredient: MealFormIngredient,
): MealIngredientInput | null => {
  const name = formIngredient.name.trim();
  if (!name) {
    return null;
  }
  // Mirror the server schema's caps (MealInputSchema: name ≤ 200, unit
  // ≤ 50, servings-to-cook a positive integer, servings-to-eat any
  // non-negative number) so an over-limit entry fails here
  // with a field-specific message instead of a generic server rejection.
  if (name.length > 200) {
    throw new Error('Enter an ingredient name of 200 characters or fewer.');
  }
  const unit = formIngredient.unit.trim();
  if (unit.length > 50) {
    throw new Error(`Enter a unit of 50 characters or fewer for “${name}”.`);
  }
  const quantityText = formIngredient.quantity.trim();
  const quantity = quantityText === '' ? null : Number(quantityText);
  if (quantity !== null && (!Number.isFinite(quantity) || quantity <= 0)) {
    throw new Error(`Enter a valid quantity for “${name}”.`);
  }
  const {servingsToCook, servingsToEat} = parseFormServings(
    formIngredient,
    name,
  );
  return {name, quantity, unit: unit || null, servingsToCook, servingsToEat};
};

const parseFormServings = (
  formIngredient: MealFormIngredient,
  name: string,
): {servingsToCook: number; servingsToEat: number} => {
  const servingsText = formIngredient.servings.trim();
  const servingsToCook = servingsText === '' ? 1 : Number(servingsText);
  if (!Number.isInteger(servingsToCook) || servingsToCook < 0) {
    throw new Error(`Enter valid servings to cook for “${name}”.`);
  }
  const servingsToEatText = formIngredient.servingsToEat.trim();
  // Blank eat defaults to cook (#363); cook 0 = leftovers (#540), so a
  // blank eat falls back to 1 instead of following cook to 0 — mirroring
  // the server's positive fallback in saveMeal. An explicitly entered
  // eat may be 0 (eats none) or fractional (#541).
  const servingsToEat =
    servingsToEatText === ''
      ? servingsToCook > 0
        ? servingsToCook
        : 1
      : Number(servingsToEatText);
  // Servings-to-eat may be 0 (eats none) or fractional (#541); only the
  // cook side stays an integer.
  if (!Number.isFinite(servingsToEat) || servingsToEat < 0) {
    throw new Error(`Enter valid servings to eat for “${name}”.`);
  }
  return {servingsToCook, servingsToEat};
};

export const mealPlanEntryKey = (kind: 'meal' | 'recipe', id: string): string =>
  `${kind}:${id}`;

export const parseMealPlanEntryKey = (
  key: string,
): {kind: 'meal' | 'recipe'; id: string} => {
  const colon = key.indexOf(':');
  const kind = key.slice(0, colon);
  const id = key.slice(colon + 1);
  if (kind !== 'meal' && kind !== 'recipe') {
    throw new Error(`Invalid meal plan entry key: ${key}`);
  }
  return {kind, id};
};

export const buildMealInputFromForm = (args: {
  title: string;
  notes: string;
  selectedRecipeIds: string[];
  /** Servings to cook by recipe id (#363). */
  servingsByRecipeId: Record<string, number>;
  /**
   * Servings to eat by recipe id (#363); a missing entry defaults server-side
   * to that entry's servings-to-cook (eat = cook).
   */
  servingsToEatByRecipeId?: Record<string, number>;
  /**
   * The form's direct-ingredient rows (#362). Omitted means the caller does not
   * manage direct ingredients, so the payload omits them too (the server
   * preserves stored rows on an omitted list); a provided list — empty included
   * — is sent in full and replaces them.
   */
  formIngredients?: MealFormIngredient[];
}): MealInput => ({
  title: args.title.trim(),
  notes: args.notes.trim() || null,
  recipes: args.selectedRecipeIds.map(recipeId => ({
    recipeId,
    servingsToCook: args.servingsByRecipeId[recipeId],
    servingsToEat: args.servingsToEatByRecipeId?.[recipeId],
  })),
  ...(args.formIngredients
    ? {
        ingredients: args.formIngredients
          .map(parseFormIngredient)
          .filter(
            (ingredient): ingredient is MealIngredientInput =>
              ingredient !== null,
          ),
      }
    : {}),
});

export const buildMealPlanInputFromForm = (args: {
  title: string;
  notes: string;
  startsOn: string;
  endsOn: string;
  selectedKeys: string[];
  quantityByKey: Record<string, number>;
  /** Servings to cook by recipe id (#363). */
  servingsByRecipeId: Record<string, number>;
  /**
   * Servings to eat by recipe id (#363); a missing entry defaults server-side
   * to that entry's servings-to-cook (eat = cook).
   */
  servingsToEatByRecipeId?: Record<string, number>;
  /**
   * Day assignment by entry key (#539): `YYYY-MM-DD`, or '' / missing for no
   * day. Sent as `day` only when non-empty, so an unassigned entry stays
   * day-less instead of being pinned to a fabricated date.
   */
  dayByKey?: Record<string, string>;
}): MealPlanInput => ({
  title: args.title.trim(),
  notes: args.notes.trim() || null,
  startsOn: args.startsOn.trim() || null,
  endsOn: args.endsOn.trim() || null,
  entries: args.selectedKeys.map(key => {
    const {kind, id} = parseMealPlanEntryKey(key);
    const day = (args.dayByKey?.[key]?.trim() ?? '') || null;
    if (kind === 'meal') {
      return {mealId: id, quantity: args.quantityByKey[key] ?? 1, day};
    }
    return {
      recipeId: id,
      quantity: args.quantityByKey[key] ?? 1,
      servingsToCook: args.servingsByRecipeId[id],
      servingsToEat: args.servingsToEatByRecipeId?.[id],
      day,
    };
  }),
});

