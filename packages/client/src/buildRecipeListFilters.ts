import type {RecipeListFilters} from './recipesListUrl.js';
import type {FilterFieldState} from './useFilterFieldState.js';

const parseOptionalNumberInput = (value: string): number | undefined => {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }
  return parsed;
};

export const buildRecipeListFilters = (
  fields: FilterFieldState,
  deferredSearch: string,
  deferredIngredient: string,
): RecipeListFilters => {
  const filters: RecipeListFilters = {
    minCalories: parseOptionalNumberInput(fields.minCalories),
    maxCalories: parseOptionalNumberInput(fields.maxCalories),
    minSatiety: parseOptionalNumberInput(fields.minSatiety),
    maxSatiety: parseOptionalNumberInput(fields.maxSatiety),
    // Relevance while searching (#921): the server defaults to relevance
    // only when the request carries no explicit sort (#612), but the list
    // surfaces always send the filter state's sort — whose default is
    // 'newest' — so searches were ordered by recency and fuzzy near-miss
    // floods buried the exact match. While a search is present, the
    // untouched default sort means relevance; any sort the user actually
    // picked still wins.
    sort:
      deferredSearch && fields.sort === 'newest' ? 'relevance' : fields.sort,
    sortDir: fields.sortDir,
  };
  if (deferredSearch) {
    filters.search = deferredSearch;
  }
  if (deferredIngredient) {
    filters.ingredient = deferredIngredient;
  }
  return filters;
};
