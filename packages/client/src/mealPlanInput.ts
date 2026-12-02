import type {MealPlanDetail, MealPlanInput} from '@eciperay/types';

/**
 * Rebuild the whole-plan PUT input from a plan detail: title,
 * notes, and dates ride along unchanged; entries map in array
 * order (the server re-inserts in input order, so array order
 * IS the plan order), each carrying its `day`. The plan's
 * current `updatedAt` becomes `expectedUpdatedAt` — the
 * optimistic-concurrency token the server checks.
 */
export const buildMealPlanInputFromDetail = (
  plan: MealPlanDetail,
): MealPlanInput => ({
  title: plan.title,
  notes: plan.notes,
  startsOn: plan.startsOn,
  endsOn: plan.endsOn,
  expectedUpdatedAt: plan.updatedAt,
  entries: plan.entries.map(entry =>
    entry.type === 'meal'
      ? {mealId: entry.mealId, quantity: entry.quantity, day: entry.day}
      : {
          recipeId: entry.recipeId,
          quantity: entry.quantity,
          servingsToCook: entry.servingsToCook,
          servingsToEat: entry.servingsToEat,
          day: entry.day,
        },
  ),
});

