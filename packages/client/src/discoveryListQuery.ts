import type {
  DiscoveryFeedItem,
  PublicRecipeDiscoveryItem,
} from '@eciperay/types';

import {queryKeys} from './queryKeys.js';
import {
  getRecipeListNextPageParam,
  RECIPE_LIST_PAGE_SIZE,
  toListParams,
} from './recipeListParams.js';
import type {RecipeListFilters, RecipeListParams} from './recipesListUrl.js';

type ListPublicRecipesFn = (
  params?: RecipeListParams,
) => Promise<PublicRecipeDiscoveryItem[]>;

type DiscoveryFeedFn = (params: {
  limit: number;
  offset: number;
}) => Promise<DiscoveryFeedItem[]>;

/**
 * The signed-in ranked discovery feed (#794 tranche 2) as an infinite
 * query: the feed endpoint paginates by offset/limit only (ranking is
 * server-side and there is no filter state), so the existing
 * infinite-query shape is adapted by feeding each pageParam straight
 * through as the offset. Keyed per user — the feed is personalized, so
 * one account's ranking must never render under another's session.
 */
export const discoveryFeedInfiniteQueryOptions = (
  feed: DiscoveryFeedFn,
  userId: string,
) => ({
  queryKey: queryKeys.discoveryFeed(userId),
  queryFn: ({pageParam}: {pageParam: number}) =>
    feed({limit: RECIPE_LIST_PAGE_SIZE, offset: pageParam}),
  initialPageParam: 0,
  getNextPageParam: getRecipeListNextPageParam,
});

export const publicRecipeDiscoveryInfiniteQueryOptions = (
  listPublic: ListPublicRecipesFn,
  filters: RecipeListFilters = {},
) => ({
  queryKey: queryKeys.publicRecipeDiscovery(filters),
  queryFn: ({pageParam}: {pageParam: number}) =>
    listPublic({
      ...toListParams(filters, pageParam),
      sort: filters.sort ?? 'newest',
    }),
  initialPageParam: 0,
  getNextPageParam: getRecipeListNextPageParam,
});
