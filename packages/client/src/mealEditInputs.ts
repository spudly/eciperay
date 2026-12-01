import type {MealDetail, MealInput} from '@eciperay/types';

import type {ApiError} from './createApiClient.js';

/** True when an API error is the plan/meal PUT's 409 conflict
 * (a stale `expectedUpdatedAt`). */
export const isConflictError = (error: unknown): boolean =>
  (error as ApiError | null | undefined)?.status === 409;


/**
 * Meal-content edits (#646, tranche 1): recipes inside a meal
 * are edited through the meals API's whole-object PUT. These
 * builders turn a MealDetail plus one member edit into the
 * MealInput for that PUT — title/notes ride along, every other
 * member keeps its servings, and the meal's current
 * `updatedAt` becomes `expectedUpdatedAt`. Editing a member
 * edits the SHARED meal (every plan using it) — the DS page
 * labels that through the entry's shared-meal note; there is
 * deliberately no fork here (approved lean, open question 1).
 */
export const buildMealInputFromDetail = (meal: MealDetail): MealInput => ({
  title: meal.title,
  notes: meal.notes,
  expectedUpdatedAt: meal.updatedAt,
  recipes: meal.members.map(member => ({
    recipeId: member.recipeId,
    servingsToCook: member.servingsToCook,
    servingsToEat: member.servingsToEat,
  })),
  ingredients: meal.ingredients.map(ingredient => ({
    name: ingredient.name,
    quantity: ingredient.quantity,
    unit: ingredient.unit,
    servingsToCook: ingredient.servingsToCook,
    servingsToEat: ingredient.servingsToEat,
  })),
});

export const buildMealInputWithMemberServings = (
  meal: MealDetail,
  recipeId: string,
  servings: {servingsToCook: number; servingsToEat: number},
): MealInput => {
  const input = buildMealInputFromDetail(meal);
  return {
    ...input,
    recipes: input.recipes.map(member =>
      member.recipeId === recipeId ? {...member, ...servings} : member,
    ),
  };
};

export const buildMealInputWithoutMember = (
  meal: MealDetail,
  recipeId: string,
): MealInput => {
  const input = buildMealInputFromDetail(meal);
  return {
    ...input,
    recipes: input.recipes.filter(member => member.recipeId !== recipeId),
  };
};

export const buildMealInputWithAddedRecipe = (
  meal: MealDetail,
  recipeId: string,
  servings?: {servingsToCook: number; servingsToEat: number},
): MealInput => {
  const input = buildMealInputFromDetail(meal);
  if (input.recipes.some(member => member.recipeId === recipeId)) {
    return input;
  }
  return {
    ...input,
    recipes: [
      ...input.recipes,
      {
        recipeId,
        ...(servings
          ? {
              servingsToCook: servings.servingsToCook,
              servingsToEat: servings.servingsToEat,
            }
          : {}),
      },
    ],
  };
};

/** Save one meal-content edit with the same 409 protocol as
 * plan edits: refetch the meal, rebuild the input from the
 * fresh meal through the same builder, PUT once more. */
export const saveMealEdit = async (args: {
  meal: MealDetail;
  buildInput: (meal: MealDetail) => MealInput;
  put: (id: string, input: MealInput) => Promise<MealDetail>;
  refetch: (id: string) => Promise<MealDetail>;
}): Promise<MealDetail> => {
  try {
    return await args.put(args.meal.id, args.buildInput(args.meal));
  } catch (error) {
    if (!isConflictError(error)) {
      throw error;
    }
    const fresh = await args.refetch(args.meal.id);
    return args.put(fresh.id, args.buildInput(fresh));
  }
};
