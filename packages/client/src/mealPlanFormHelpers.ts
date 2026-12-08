import type {Meal, MealPlanDetail} from '@eciperay/types';

import {mealPlanEntryKey} from './mealUiHelpers.js';
import type {MealPlanFormEntryOption} from './ui/mealViewComponents.js';

export type MealPlanEditRecipeOption = {
  id: string;
  title: string;
  servings: number;
};

export type MealPlanFormDraft = {
  title: string;
  notes: string;
  startsOn: string;
  endsOn: string;
  selectedKeys: string[];
  quantityByKey: Record<string, number>;
  /** Servings to cook by recipe id (#363). */
  servingsByRecipeId: Record<string, number>;
  /** Servings to eat by recipe id (#363). */
  servingsToEatByRecipeId: Record<string, number>;
  /**
   * Day assignment by entry key (#539): `YYYY-MM-DD`, or '' for no day. The DS
   * form page has no day control, so this rides the form state (set
   * programmatically / by future host controls) into the payload.
   */
  dayByKey: Record<string, string>;
};

type MealPlanFormDraftMaps = {
  keys: string[];
  quantities: Record<string, number>;
  servings: Record<string, number>;
  servingsToEat: Record<string, number>;
  days: Record<string, string>;
};

const recordDraftEntry = (
  maps: MealPlanFormDraftMaps,
  entry: MealPlanDetail['entries'][number],
): void => {
  if (entry.type === 'meal') {
    const key = mealPlanEntryKey('meal', entry.mealId);
    maps.keys.push(key);
    maps.quantities[key] = entry.quantity;
    maps.days[key] = entry.day ?? '';
  } else {
    const key = mealPlanEntryKey('recipe', entry.recipeId);
    maps.keys.push(key);
    maps.quantities[key] = entry.quantity;
    maps.servings[entry.recipeId] = entry.servingsToCook;
    maps.servingsToEat[entry.recipeId] = entry.servingsToEat;
    maps.days[key] = entry.day ?? '';
  }
};

export const mealPlanFormDraftFromDetail = (
  plan: MealPlanDetail,
): MealPlanFormDraft => {
  const keys: string[] = [];
  const quantities: Record<string, number> = {};
  const servings: Record<string, number> = {};
  const servingsToEat: Record<string, number> = {};
  const days: Record<string, string> = {};
  const maps = {keys, quantities, servings, servingsToEat, days};
  for (const entry of plan.entries) {
    recordDraftEntry(maps, entry);
  }
  return {
    title: plan.title,
    notes: plan.notes ?? '',
    startsOn: plan.startsOn ?? '',
    endsOn: plan.endsOn ?? '',
    selectedKeys: keys,
    quantityByKey: quantities,
    servingsByRecipeId: servings,
    servingsToEatByRecipeId: servingsToEat,
    dayByKey: days,
  };
};

/**
 * Entry options for the entries a plan already carries, built from the plan
 * detail itself: under the search autocomplete (#359) a selected entry need not
 * appear in the current search results, so its view-model (title, and a
 * recipe's own servings) must come from the plan, not from a results lookup.
 */
export const buildMealPlanFormEntryOptionsFromDetail = (
  plan: MealPlanDetail,
): MealPlanFormEntryOption[] =>
  plan.entries.map(entry =>
    entry.type === 'meal'
      ? ({kind: 'meal', id: entry.mealId, title: entry.title} as const)
      : ({
          kind: 'recipe',
          id: entry.recipeId,
          title: entry.title,
          servings: entry.recipeServings,
        } as const),
  );

export const buildMealPlanFormEntryOptions = (
  meals: Meal[],
  recipes: MealPlanEditRecipeOption[],
): MealPlanFormEntryOption[] => {
  // The suggestion list is assembled from two sources concatenated here
  // (client-matched meals + server-searched recipes) — dedupe by entry
  // key (kind + id), first occurrence wins (#386), so the same recipe
  // (or meal) can never appear twice in the picker's suggestions even
  // if a source list itself contains it twice.
  const seenKeys = new Set<string>();
  const options: MealPlanFormEntryOption[] = [];
  const all: MealPlanFormEntryOption[] = [
    ...meals.map(
      meal => ({kind: 'meal', id: meal.id, title: meal.title}) as const,
    ),
    ...recipes.map(
      recipe =>
        ({
          kind: 'recipe',
          id: recipe.id,
          title: recipe.title,
          servings: recipe.servings,
        }) as const,
    ),
  ];
  for (const option of all) {
    const key = mealPlanEntryKey(option.kind, option.id);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      options.push(option);
    }
  }
  return options;
};

export {mealPlanEntryToggleResult} from './mealPlanEntryToggle.js';
