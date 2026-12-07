import type {Meal, MealPlanDetail} from '@eciperay/types';
import {useEffect, useMemo, useState} from 'react';

import {mealPlanEntryKey} from './mealUiHelpers.js';
import {
  buildMealPlanFormEntryOptions,
  buildMealPlanFormEntryOptionsFromDetail,
  type MealPlanEditRecipeOption,
} from './mealPlanFormHelpers.js';
import type {MealPlanFormEntryOption} from './ui/mealViewComponents.js';

export type MealPlanEditFormArgs = {
  plan?: MealPlanDetail | null;
  meals: Meal[];
  recipes: MealPlanEditRecipeOption[];
  /**
   * The picker's current search text: meals are matched against it client-side
   * (the meals endpoint has no search), while `recipes` already holds the
   * server-side recipe search results for it.
   */
  searchText?: string;
};

export const useMealPlanEntryOptions = (args: MealPlanEditFormArgs) =>
  useMemo(() => {
    // Word-by-word matching, mirroring the server's recipe search
    // (#385): every word of the search text must appear somewhere in
    // the meal's title, so a multi-word search matches even when the
    // words are not contiguous in the title — the meals half of the
    // picker must not be stricter than the recipe half.
    const queryWords = (args.searchText ?? '')
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 0);
    const matchingMeals =
      queryWords.length > 0
        ? args.meals.filter(meal => {
            const title = meal.title.toLowerCase();
            return queryWords.every(word => title.includes(word));
          })
        : args.meals;
    return buildMealPlanFormEntryOptions(matchingMeals, args.recipes);
  }, [args.meals, args.recipes, args.searchText]);

const buildMergedMealPlanOptions = (
  meals: Meal[],
  recipes: MealPlanEditRecipeOption[],
  plan?: MealPlanDetail | null,
) => {
  // Merge the sources with plan precedence BEFORE comparing against
  // the previous state: the plan being edited is authoritative for
  // its own entries, so its options overwrite any list/search option
  // for the same key in the merged set. Comparing only the merged
  // result matters — applying the sources one after another directly
  // to the accumulated map lets a disagreeing search result overwrite
  // a plan entry and the plan pass then restore it, leaving `changed`
  // true even though the final map is identical to the previous one.
  const merged = new Map<string, MealPlanFormEntryOption>();
  for (const option of buildMealPlanFormEntryOptions(meals, recipes)) {
    merged.set(mealPlanEntryKey(option.kind, option.id), option);
  }
  if (plan) {
    for (const option of buildMealPlanFormEntryOptionsFromDetail(plan)) {
      merged.set(mealPlanEntryKey(option.kind, option.id), option);
    }
  }
  return merged;
};

const mergeIntoKnownOptions =
  (merged: Map<string, MealPlanFormEntryOption>) =>
  (previous: Map<string, MealPlanFormEntryOption>) => {
    // Bail out when nothing actually changed: hosts rebuild the meals /
    // recipes arrays on every render, so without this the effect would
    // set state on every render and loop forever.
    let changed = false;
    const next = new Map(previous);
    for (const [key, option] of merged) {
      const existing = next.get(key);
      if (
        existing?.title !== option.title ||
        (existing.kind === 'recipe' && option.kind === 'recipe'
          ? existing.servings !== option.servings
          : existing.kind !== option.kind)
      ) {
        next.set(key, option);
        changed = true;
      }
    }
    return changed ? next : previous;
  };

export const useKnownMealPlanOptions = (args: MealPlanEditFormArgs) => {
  // Every entry option the form has ever seen, accumulated across
  // searches: a selected entry's view-model must survive later searches
  // that no longer return it (#359 — the selected steppers work even
  // when the item is not in the current results).
  const [knownOptions, setKnownOptions] = useState<
    Map<string, MealPlanFormEntryOption>
  >(() => new Map());
  useEffect(() => {
    // Both meal-plan hosts rebuild `recipes` on every render, so a
    // spurious change in the merged map would return a new map on
    // every render, retrigger this effect, and freeze the editor.
    const merged = buildMergedMealPlanOptions(
      args.meals,
      args.recipes,
      args.plan,
    );
    setKnownOptions(mergeIntoKnownOptions(merged));
  }, [args.meals, args.recipes, args.plan]);
  return knownOptions;
};
