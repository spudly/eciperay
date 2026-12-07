import type {
  DiscoveryFeedItem,
  HiddenRecipeItem,
  RecipeDisinterest,
  RecipeInterestSignal,
  RecipeShowLess,
  RecordInterestSignalInput,
  SavedRecipe,
  SavedRecipeItem,
  ShowLessItem,
  UserFollow,
} from '@eciperay/types';

import type {ApiClient} from './createApiClient.js';

export type DiscoveryPageParams = {limit?: number; offset?: number};

const buildPagedPath = (path: string, params?: DiscoveryPageParams) => {
  const query = new URLSearchParams();
  if (params?.limit !== undefined) {
    query.set('limit', String(params.limit));
  }
  if (params?.offset !== undefined) {
    query.set('offset', String(params.offset));
  }
  const queryString = query.toString();
  return queryString ? `${path}?${queryString}` : path;
};

const createSavedApi = (client: ApiClient) => ({
  save: (recipeId: string) =>
    client.fetch<SavedRecipe>(`/discovery/saved/${recipeId}`, {
      method: 'PUT',
    }),
  unsave: (recipeId: string) =>
    client.fetch<undefined>(`/discovery/saved/${recipeId}`, {
      method: 'DELETE',
    }),
  listSaved: (params?: DiscoveryPageParams) =>
    client.fetch<SavedRecipeItem[]>(
      buildPagedPath('/discovery/saved', params),
    ),
});

const createHiddenApi = (client: ApiClient) => ({
  hide: (recipeId: string) =>
    client.fetch<RecipeDisinterest>(`/discovery/hidden/${recipeId}`, {
      method: 'PUT',
    }),
  unhide: (recipeId: string) =>
    client.fetch<undefined>(`/discovery/hidden/${recipeId}`, {
      method: 'DELETE',
    }),
  listHidden: (params?: DiscoveryPageParams) =>
    client.fetch<HiddenRecipeItem[]>(
      buildPagedPath('/discovery/hidden', params),
    ),
});

const createFollowingApi = (client: ApiClient) => ({
  listFollowing: () => client.fetch<UserFollow[]>('/discovery/following'),
  follow: (userId: string) =>
    client.fetch<UserFollow>(`/discovery/following/${userId}`, {
      method: 'PUT',
    }),
  unfollow: (userId: string) =>
    client.fetch<undefined>(`/discovery/following/${userId}`, {
      method: 'DELETE',
    }),
});

const createShowLessApi = (client: ApiClient) => ({
  showLess: (recipeId: string) =>
    client.fetch<RecipeShowLess>(`/discovery/recipes/${recipeId}/show-less`, {
      method: 'POST',
    }),
  undoShowLess: (recipeId: string) =>
    client.fetch<undefined>(`/discovery/recipes/${recipeId}/show-less`, {
      method: 'DELETE',
    }),
  listShowLess: () => client.fetch<ShowLessItem[]>('/discovery/show-less'),
});

/**
 * Discovery (#622/#623/#794): the ranked feed, saves, hard hides, follows,
 * and soft signals.
 *
 * - Save is a bookmark, not a copy; listSaved returns full card data for the
 *   recipes still visible to the saver.
 * - Hard hide ("not interested") excludes a recipe from the user's discovery
 *   surfaces until they unhide it from the Hidden recipes list.
 * - "Show less like this" is the soft counterpart: recording a source
 *   down-ranks similar recipes — it never hides the source itself; undo
 *   restores the ranking. Its list backs the Settings "Show less like this"
 *   list (next to Hidden recipes).
 * - Interest signals are soft engagement facts (dwell = interest, quick
 *   swipe-past = disinterest) that feed ranking only.
 */
export const createDiscoveryApi = (client: ApiClient) => ({
  feed: (params?: DiscoveryPageParams) =>
    client.fetch<DiscoveryFeedItem[]>(
      buildPagedPath('/discovery/feed', params),
    ),
  ...createSavedApi(client),
  ...createHiddenApi(client),
  recordSignal: (recipeId: string, input: RecordInterestSignalInput) =>
    client.fetch<RecipeInterestSignal>(`/discovery/signals/${recipeId}`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  ...createFollowingApi(client),
  ...createShowLessApi(client),
});
