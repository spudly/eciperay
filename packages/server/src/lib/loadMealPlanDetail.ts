import type {
  MealPlanDetail,
  MealPlanEntry,
  MealPlanNutrition,
  NutritionStatus,
} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  aggregatePlanNutrition,
  planDayCount,
} from './aggregateRecipePortionsNutrition.js';
import {comparePlanToGoals} from './comparePlanToGoals.js';
import {loadMealDetail} from './loadMealDetail.js';
import {
  loadAccessibleRecipe,
  loadRecipeRowIgnoringAccess,
  type AccessibleRecipeRow,
} from './mealRecipeAccess.js';
import {fetchNutritionGoals} from './nutritionGoalsQueries.js';
import {canReadRecipe, toRecipeAccessRecord} from './recipeAccess.js';
import {userHasShareAccess} from './shareGrant.js';

type QueryFn = typeof defaultQuery;

const PLAN_SQL = `
  select id, user_id, title, notes, starts_on, ends_on, created_at, updated_at
  from meal_plans
  where id = $1 and user_id = $2
`;

const ENTRIES_SQL = `
  select id, meal_plan_id, sort_order, quantity, meal_id, recipe_id, servings, servings_to_eat, day
  from meal_plan_entries
  where meal_plan_id = $1
  order by sort_order asc, id asc
`;

type PlanRow = {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  // node-postgres returns DATE columns as JS Date objects by default;
  // the row typing must admit both representations (see dateOnly).
  starts_on: string | Date | null;
  ends_on: string | Date | null;
  // timestamptz columns also arrive as JS Date objects (see dateOnly).
  created_at: string | Date;
  updated_at: string | Date;
};

type EntryRow = {
  id: string;
  meal_plan_id: string;
  sort_order: number;
  quantity: number;
  meal_id: string | null;
  recipe_id: string | null;
  servings: number | null;
  // numeric since #541: node-postgres returns numeric columns as
  // strings, so the stored value may arrive as e.g. "0.5".
  servings_to_eat: number | string | null;
  // DATE column (#539): arrives as a JS Date like starts_on (see dateOnly).
  day: string | Date | null;
};

const dateOnly = (value: string | Date | null): string | null => {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    // Format from local date components: toISOString() would shift the
    // calendar day for Date objects parsed at local midnight.
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${value.getFullYear()}-${month}-${day}`;
  }
  return value.slice(0, 10);
};

/**
 * Normalize a timestamptz value to the ISO string the detail types declare.
 * Unlike the date-only fields, a timestamp's instant is unambiguous, so
 * `toISOString()` is the correct conversion for Date instances.
 */
const timestampString = (value: string | Date): string =>
  value instanceof Date ? value.toISOString() : value;

const recipeEntryNutrition = (
  recipe: AccessibleRecipeRow,
  servings: number,
  accessLost: boolean,
) =>
  aggregatePlanNutrition(
    [
      {
        kind: 'portions',
        quantity: 1,
        portions: [
          {
            servings,
            recipeServings: recipe.servings,
            calories: recipe.calories,
            proteinG: recipe.protein_g,
            carbsG: recipe.carbs_g,
            fatG: recipe.fat_g,
            fiberG: recipe.fiber_g,
            sugarG: recipe.sugar_g,
            sodiumMg: recipe.sodium_mg,
            preparedWeightG: recipe.prepared_weight_g,
            nutritionStatus: recipe.nutrition_status,
            accessLost,
          },
        ],
      },
    ],
    null,
  );

export const loadMealPlanDetail = async (
  planId: string,
  userId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<MealPlanDetail | null> => {
  const planResult = await queryFn(PLAN_SQL, [planId, userId]);
  const plan = planResult.rows[0] as PlanRow | undefined;
  if (!plan) {
    return null;
  }

  const entriesResult = await queryFn(ENTRIES_SQL, [planId]);
  const entryRows = entriesResult.rows as EntryRow[];
  const entries: MealPlanEntry[] = [];
  const planNutritionInputs: Parameters<typeof aggregatePlanNutrition>[0] = [];

  for (const row of entryRows) {
    if (row.meal_id) {
      const meal = await loadMealDetail(row.meal_id, userId, queryFn);
      if (!meal) {
        continue;
      }
      entries.push({
        type: 'meal',
        id: row.id,
        mealId: row.meal_id,
        sortOrder: row.sort_order,
        quantity: row.quantity,
        day: dateOnly(row.day),
        title: meal.title,
        memberCount: meal.memberCount,
        recipeCount: meal.recipeCount,
        nutrition: meal.nutrition,
      });
      if (meal.nutrition) {
        planNutritionInputs.push({
          kind: 'aggregated',
          nutrition: meal.nutrition,
          quantity: row.quantity,
        });
      }
      continue;
    }

    if (!row.recipe_id) {
      continue;
    }

    const accessible = await loadAccessibleRecipe(
      row.recipe_id,
      userId,
      queryFn,
    );
    const raw =
      accessible ?? (await loadRecipeRowIgnoringAccess(row.recipe_id, queryFn));
    const hasShareGrant = await userHasShareAccess(
      row.recipe_id,
      userId,
      queryFn,
    );
    const accessLost =
      !accessible ||
      !raw ||
      !canReadRecipe(toRecipeAccessRecord(raw), {userId, hasShareGrant});
    const servingsToCook = row.servings ?? raw?.servings ?? 1;
    // Parse the numeric eat column back to a number (#541: pg returns
    // numeric as a string); a stored 0 is a real value (eats none) and
    // only a null falls back to servings-to-cook.
    const servingsToEat =
      row.servings_to_eat === null || row.servings_to_eat === undefined
        ? servingsToCook
        : Number(row.servings_to_eat);
    // Plan nutrition is what the owner eats (#363): scale the entry's
    // nutrition by servings-to-eat. (Meal entries need no split here:
    // a meal's own eaten nutrition already comes from loadMealDetail.)
    const nutrition = raw
      ? recipeEntryNutrition(raw, servingsToEat, accessLost)
      : null;
    const readableRecipe = accessLost ? null : raw;
    const nutritionStatus = (readableRecipe?.nutrition_status ??
      null) as NutritionStatus | null;

    entries.push({
      type: 'recipe',
      id: row.id,
      recipeId: row.recipe_id,
      sortOrder: row.sort_order,
      quantity: row.quantity,
      day: dateOnly(row.day),
      servingsToCook,
      servingsToEat,
      title: raw?.title ?? 'Unavailable recipe',
      imageUrl: raw?.image_url ?? null,
      recipeServings: raw?.servings ?? servingsToCook,
      accessLost,
      nutrition,
      satietyScore: readableRecipe?.satiety_score ?? null,
      nutritionStatus,
      calories: readableRecipe?.calories ?? null,
      proteinG: readableRecipe?.protein_g ?? null,
      carbsG: readableRecipe?.carbs_g ?? null,
      fatG: readableRecipe?.fat_g ?? null,
      fiberG: readableRecipe?.fiber_g ?? null,
    });

    if (nutrition) {
      planNutritionInputs.push({
        kind: 'aggregated',
        nutrition,
        quantity: row.quantity,
      });
    }
  }

  const startsOn = dateOnly(plan.starts_on);
  const endsOn = dateOnly(plan.ends_on);
  // Per-day averages (#363): the date-range day count stays the
  // denominator for this plan-wide average, as before. Entries now carry
  // an optional day (#539), but most stored entries have none, so a
  // days-with-entries count still cannot be derived reliably; the
  // per-day figures the week view shows are computed host-side from the
  // grouped entries instead (see groupMealPlanEntriesByDay).
  const dayCount = planDayCount(startsOn, endsOn);
  const nutrition: MealPlanNutrition = aggregatePlanNutrition(
    planNutritionInputs,
    dayCount,
  );
  const goals = await fetchNutritionGoals(userId, queryFn);
  const goalProgress = comparePlanToGoals(nutrition, goals);

  return {
    id: plan.id,
    userId: plan.user_id,
    title: plan.title,
    notes: plan.notes,
    startsOn,
    endsOn,
    entryCount: entries.length,
    nutrition,
    goalProgress,
    createdAt: timestampString(plan.created_at),
    updatedAt: timestampString(plan.updated_at),
    entries,
  };
};
