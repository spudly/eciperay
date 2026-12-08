import type {PublicRecipeDiscoveryItem, RecipeDetail} from '@eciperay/types';

import {
  HOME_RECENT_RECIPE_COUNT,
  HOME_RECIPE_RAIL_COUNT,
} from './homeCopy.js';
import {queryKeys} from './queryKeys.js';
import {
  getRecentRecipeIds,
  removeRecipeView,
  type RecipeViewHistoryStorage,
} from './recipeViewHistory.js';
import type {RecipeListParams} from './recipesListUrl.js';

type GetRecipeFn = (id: string) => Promise<RecipeDetail>;
type ListPublicRecipesFn = (
  params?: RecipeListParams,
) => Promise<PublicRecipeDiscoveryItem[]>;

export const homeRecentlyViewedRecipesQueryOptions = (
  getRecipe: GetRecipeFn,
  storage: RecipeViewHistoryStorage,
  logPruneFailure?: (error: unknown) => void,
) => ({
  queryKey: queryKeys.recipes('home-recently-viewed'),
  queryFn: async (): Promise<RecipeDetail[]> => {
    const ids = await getRecentRecipeIds(storage, HOME_RECENT_RECIPE_COUNT);
    const recipes: RecipeDetail[] = [];

    for (const id of ids) {
      try {
        recipes.push(await getRecipe(id));
      } catch {
        // Pruning a missing recipe from history is best-effort: a
        // storage write failure must not reject the whole query and
        // leave the (already gone) recipe's card in the cached list.
        await removeRecipeView(storage, id).catch((error: unknown) => {
          logPruneFailure?.(error);
        });
      }
    }

    return recipes;
  },
});

/**
 * The unified landing page's recipe rail (#832, Stephen's decisions
 * 2026-12-03): PUBLIC recipes only, for guests and signed-in users
 * alike — a signed-in user's own recipes live in the page's
 * personalized lead, never in the rail. Highest-rated first: the
 * server's `rating` sort orders by community rating average
 * descending with `updated_at` descending as the tiebreak, which is
 * exactly the approved rail order, so the rail is a single first-page
 * fetch at the rail size — no paging, no client-side re-sort.
 */
export const homeRecipeRailQueryOptions = (
  listPublic: ListPublicRecipesFn,
) => ({
  queryKey: queryKeys.recipes('home-recipe-rail'),
  queryFn: (): Promise<PublicRecipeDiscoveryItem[]> =>
    listPublic({
      limit: HOME_RECIPE_RAIL_COUNT,
      offset: 0,
      sort: 'rating',
      sortDir: 'desc',
    }),
});

