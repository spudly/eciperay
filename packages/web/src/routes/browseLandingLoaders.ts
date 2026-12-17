import {
  createApiClient,
  createEciperayClient,
  discoveryFeedInfiniteQueryOptions,
  homeRecipeRailQueryOptions,
  homeTodaysMealPlanQueryOptions,
  publicRecipeDiscoveryInfiniteQueryOptions,
  queryKeys,
  recipeListInfiniteQueryOptions,
  sharedWithMeInfiniteQueryOptions,
  type RecipeListFilters,
} from '@eciperay/client';
import type {LoaderFunction} from 'react-router-dom';

import type {SsrLoaderContext} from './recipeRouteLoader.js';

const createSsrApi = (ssrContext: SsrLoaderContext) =>
  createEciperayClient(
    createApiClient({
      baseUrl: ssrContext.apiBaseUrl,
      getToken: () => Promise.resolve(ssrContext.session?.access_token ?? null),
    }),
  );

/**
 * The browse filters a server request can know (#984 R2): the two
 * hosts seed their one search state from the header search's `q`
 * param, and every other filter arrives via history-entry state,
 * which a server request does not carry — so the loader prefetches
 * exactly the default-filter browse, plus the `q` search when the
 * URL carries one. That is the settled first paint for a direct
 * arrival, which is what SSR serves.
 */
const browseFilters = (request: Request): RecipeListFilters => {
  const search = new URL(request.url).searchParams.get('q') ?? '';
  return search ? {search} : {};
};

/**
 * The `/recipes` route's data loader (#984 R2). In the browser the
 * loader is a no-op — the page fetches as it always has. On the
 * server it prefetches, under the exact
 * query keys the unified browse host reads, the first page of every
 * query the settled page needs:
 *
 * - Anonymous: the public discovery browse only.
 * - Signed-in: the viewer's own list and shared-with-me list, the
 *   discovery source the host selects for the current filters (the
 *   ranked feed with no search/filter active, the public search
 *   when one is), and the saved/following lists the discovery card
 *   actions derive from.
 *
 * The query-options builders from @eciperay/client are the same
 * ones the host passes to useInfiniteQuery/useQuery, so keys and
 * fetch shapes cannot drift from the page's reads. Failures are
 * tolerated (allSettled): a failed prefetch simply is not
 * dehydrated, and the page's own fetch renders its error/empty
 * state after hydration — browse has no per-resource status to
 * record the way the recipe route records a 404.
 *
 * No host conversion to useSuspenseQuery (approved answer 1A): the
 * hosts gate on `isLoading`, which a prefetched cache settles
 * before the render, so the served HTML is the settled page without
 * a Suspense rewrite.
 */
export const recipesSsrLoader: LoaderFunction = async ({request, context}) => {
  const ssrContext = context as SsrLoaderContext | undefined;
  // The browser router hands loaders its own context object (a
  // RouterContextProvider), not the SSR context — the tell is the
  // query client only the SSR entry supplies. Without it there is
  // nothing to prefetch into, so the loader is a no-op.
  if (!ssrContext?.queryClient) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const filters = browseFilters(request);
  const {queryClient, session} = ssrContext;
  if (!session) {
    await Promise.allSettled([
      queryClient.prefetchInfiniteQuery({
        ...publicRecipeDiscoveryInfiniteQueryOptions(
          params => api.recipes.listPublic(params),
          filters,
        ),
        // Only the first page: the settled first paint shows one
        // page; the page's own load-more fetches the rest.
        pages: 1,
      }),
    ]);
    return null;
  }
  const userId = session.user.id;
  // The host's discovery-source switch (#794 tranche 2): a search
  // term is the only filter a server request can carry (see
  // browseFilters), so it alone decides feed vs public search here.
  const discoverySearchActive = Boolean(filters.search?.trim());
  await Promise.allSettled([
    queryClient.prefetchInfiniteQuery({
      ...recipeListInfiniteQueryOptions(
        params => api.recipes.list(params),
        filters,
      ),
      pages: 1,
    }),
    queryClient.prefetchInfiniteQuery({
      ...sharedWithMeInfiniteQueryOptions(
        params => api.recipes.listSharedWithMe(params),
        filters,
      ),
      pages: 1,
    }),
    discoverySearchActive
      ? queryClient.prefetchInfiniteQuery({
          ...publicRecipeDiscoveryInfiniteQueryOptions(
            params => api.recipes.listPublic(params),
            filters,
          ),
          pages: 1,
        })
      : queryClient.prefetchInfiniteQuery({
          ...discoveryFeedInfiniteQueryOptions(
            params => api.discovery.feed(params),
            userId,
          ),
          pages: 1,
        }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.savedRecipes(userId),
      queryFn: () => api.discovery.listSaved({limit: 100}),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.following(userId),
      queryFn: () => api.discovery.listFollowing(),
    }),
  ]);
  return null;
};

/**
 * The `/` route's data loader (#984 R2). Same contract as the
 * browse loader: a no-op in the browser; on the server it
 * prefetches the queries the unified landing host reads, under
 * their exact keys —
 *
 * - Both variants: the shared public recipe rail.
 * - Signed-in only: today's meal plan (the host's day selection,
 *   computed with the same UTC-day expression the host renders
 *   with).
 *
 * The recently-viewed slice is deliberately NOT prefetched: its
 * query reads the view history from browser-local storage, which
 * no server request carries — a server prefetch could only cache
 * an empty list over the client's real history. It keeps fetching
 * on the client, as before.
 */
export const landingSsrLoader: LoaderFunction = async ({context}) => {
  const ssrContext = context as SsrLoaderContext | undefined;
  // Same browser tell as the browse loader above: no SSR query
  // client in the context means a browser navigation — no-op.
  if (!ssrContext?.queryClient) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const {queryClient, session} = ssrContext;
  const today = new Date().toISOString().slice(0, 10);
  await Promise.allSettled([
    queryClient.prefetchQuery(
      homeRecipeRailQueryOptions(params => api.recipes.listPublic(params)),
    ),
    ...(session
      ? [
          queryClient.prefetchQuery(
            homeTodaysMealPlanQueryOptions(
              () => api.mealPlans.list(),
              id => api.mealPlans.get(id),
              today,
            ),
          ),
        ]
      : []),
  ]);
  return null;
};
