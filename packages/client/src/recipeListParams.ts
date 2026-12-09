import {assignDefined} from './assignDefined.js';
import type {RecipeListFilters, RecipeListParams} from './recipesListUrl.js';

export const RECIPE_LIST_PAGE_SIZE = 20;

export const getRecipeListNextPageParam = <T>(
  lastPage: T[],
  allPages: T[][],
): number | undefined => {
  if (lastPage.length < RECIPE_LIST_PAGE_SIZE) {
    return undefined;
  }
  return allPages.flat().length;
};

export const toListParams = (
  filters: RecipeListFilters,
  pageParam: number,
): RecipeListParams => {
  const params: RecipeListParams = {
    limit: RECIPE_LIST_PAGE_SIZE,
    offset: pageParam,
  };
  assignDefined(params, {
    minCalories: filters.minCalories,
    maxCalories: filters.maxCalories,
    minProteinG: filters.minProteinG,
    maxProteinG: filters.maxProteinG,
    minSatiety: filters.minSatiety,
    maxSatiety: filters.maxSatiety,
    sort: filters.sort,
    sortDir: filters.sortDir,
  });
  if (filters.search) {
    params.search = filters.search;
  }
  if (filters.ingredient) {
    params.ingredient = filters.ingredient;
  }
  return params;
};
