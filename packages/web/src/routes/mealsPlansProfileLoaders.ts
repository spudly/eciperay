import {
  createApiClient,
  createEciperayClient,
  queryKeys,
  type ApiError,
} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import {redirect, type LoaderFunction} from 'react-router-dom';

import type {SsrLoaderContext} from './recipeRouteLoader.js';

export type SignedInSsrContext = SsrLoaderContext & {session: Session};

export const createSsrApi = (ssrContext: SignedInSsrContext) =>
  createEciperayClient(
    createApiClient({
      baseUrl: ssrContext.apiBaseUrl,
      getToken: () => Promise.resolve(ssrContext.session.access_token),
    }),
  );

type SsrApi = ReturnType<typeof createSsrApi>;

/**
 * The shared gate for the signed-in loaders (#984 R3; reused by
 * the R4 interactive/admin loaders in interactiveAdminLoaders.ts).
 * In the browser the loader is a no-op — the browser router hands
 * loaders its own context object (a RouterContextProvider), not the
 * SSR context, and the tell is the query client only the SSR entry
 * supplies; the page fetches as it always has and AuthGuard handles
 * the signed-out case in client JS. On the server, a request with
 * no resolved session is answered by the handler itself with a real
 * redirect to /login (a thrown redirect the static handler turns
 * into a redirect response), not by a client-side <Navigate> the
 * static router cannot act on — and no per-user data is fetched.
 * Returns the SSR context for a signed-in server request, or null
 * when the loader has nothing to do.
 */
export const signedInSsrContext = (
  context: unknown,
): SignedInSsrContext | null => {
  const ssrContext = context as SsrLoaderContext | undefined;
  if (!ssrContext?.queryClient) {
    return null;
  }
  if (!ssrContext.session) {
    throw redirect('/login');
  }
  return ssrContext as SignedInSsrContext;
};

/**
 * Records a failed primary fetch's API status on the loader
 * context (the recipe loader's channel): the response carries the
 * status while the page renders its own not-found/error state.
 */
export const recordFetchStatus = (
  ssrContext: SsrLoaderContext,
  error: unknown,
): void => {
  const status = (error as ApiError).status;
  ssrContext.statusCodeOverride =
    typeof status === 'number' && status >= 400 ? status : 500;
};

/**
 * The `/meals` route's data loader (#984 R3). Same pattern as the
 * R2 browse/landing loaders: a request-scoped API client on the
 * trusted internal origin with the server-resolved session,
 * prefetching under the exact query keys the hub reads — the meals
 * list and the meal-plans list (the hub's two tabs) — so the served
 * HTML is the settled page and hydration reuses the cache.
 * Failures are tolerated (allSettled): a failed prefetch simply is
 * not dehydrated, and the page's own fetch renders its error/empty
 * state after hydration.
 *
 * No host conversion to useSuspenseQuery under #984 (approved
 * answer 1A): the hub gated on `isLoading`, which a prefetched
 * cache settles before the render. (#1229 tranche 2 later
 * converted the hub's reads to useSuspenseQuery; the prefetched
 * keys are unchanged, so the settled first paint is unchanged.)
 */
export const mealsHubSsrLoader: LoaderFunction = async ({context}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const {queryClient} = ssrContext;
  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.meals(),
      queryFn: () => api.meals.list(),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.mealPlans(),
      queryFn: () => api.mealPlans.list(),
    }),
  ]);
  return null;
};

/**
 * The `/meals/:mealId` route's data loader (#984 R3): prefetches
 * the meal under the exact key the detail host reads. The primary
 * fetch goes through fetchQuery so a failure records its API
 * status (404 for a missing meal) as the response's status
 * override, the way the recipe loader records its 404 — the page
 * itself renders the matching not-found state.
 */
export const mealDetailSsrLoader: LoaderFunction = async ({
  params,
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const mealId = params['mealId'] ?? '';
  try {
    await ssrContext.queryClient.fetchQuery({
      queryKey: queryKeys.meal(mealId),
      queryFn: () => api.meals.get(mealId),
    });
  } catch (error) {
    recordFetchStatus(ssrContext, error);
  }
  return null;
};

/**
 * The `/meal-plans/:planId` route's data loader (#984 R3):
 * prefetches the plan under the exact key the detail host reads,
 * plus the meal detail for every meal entry in the plan — the
 * loaded plan's content resolves each entry's member list from the
 * meals API (useMealPlanInlineEditing's useQueries), so those keys
 * are part of the settled page too. The plan fetch records its API
 * status on failure (404 for a missing plan), like the meal loader.
 * The picker's meals list and recipe search are deliberately NOT
 * prefetched: they are gated on a picker intent no server request
 * carries, and keep fetching on the client.
 */
export const mealPlanDetailSsrLoader: LoaderFunction = async ({
  params,
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const {queryClient} = ssrContext;
  const planId = params['planId'] ?? '';
  let plan: Awaited<ReturnType<SsrApi['mealPlans']['get']>> | undefined;
  try {
    plan = await queryClient.fetchQuery({
      queryKey: queryKeys.mealPlan(planId),
      queryFn: () => api.mealPlans.get(planId),
    });
  } catch (error) {
    recordFetchStatus(ssrContext, error);
  }
  if (plan) {
    const mealIds = [
      ...new Set(
        (plan.entries ?? []).flatMap(entry =>
          entry.type === 'meal' ? [entry.mealId] : [],
        ),
      ),
    ];
    await Promise.allSettled(
      mealIds.map(mealId =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.meal(mealId),
          queryFn: () => api.meals.get(mealId),
        }),
      ),
    );
  }
  return null;
};

/**
 * The `/meal-plans/:planId/shopping-list` route's data loader
 * (#984 R3): prefetches the shopping list under the exact key the
 * page reads. (#1229 tranche 2 later converted the page's read to
 * useSuspenseQuery; the prefetched key is unchanged, so the
 * settled first paint is unchanged.) The fetch records its API
 * status on failure, like the meal loader. The checked-off state
 * is browser-local storage
 * the page restores on the client — no server request carries it,
 * so it is not (and cannot be) part of the prefetch.
 */
export const shoppingListSsrLoader: LoaderFunction = async ({
  params,
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const planId = params['planId'] ?? '';
  try {
    await ssrContext.queryClient.fetchQuery({
      queryKey: queryKeys.mealPlanShoppingList(planId),
      queryFn: () => api.mealPlans.shoppingList(planId),
    });
  } catch (error) {
    recordFetchStatus(ssrContext, error);
  }
  return null;
};

/**
 * The `/profile` route's data loader (#984 R3): prefetches every
 * server-backed query the profile host and its section hooks read,
 * under their exact keys, keyed by the session's user id the same
 * way the host keys them — the entitlement, the author-display
 * settings, the show-less list, the family-sharing grants, the
 * nutrition goals, the personal access tokens, and the export
 * picker's all-recipes list (its literal `['recipes', 'export-all']`
 * key, fetched through the client's paginated listAll). The
 * feedback-preference section reads browser-local consent state, not
 * a query, so there is nothing to prefetch for it. Failures are
 * tolerated (allSettled), as in the hub loader.
 */
export const profileSsrLoader: LoaderFunction = async ({context}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const {queryClient, session} = ssrContext;
  const userId = session.user.id;
  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.entitlement(userId),
      queryFn: () => api.account.getEntitlement(),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.authorDisplay(userId),
      queryFn: () => api.account.getAuthorDisplay(),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.showLess(userId),
      queryFn: () => api.discovery.listShowLess(),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.familySharing(userId),
      queryFn: () => api.account.listFamilySharing(),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.nutritionGoals(),
      queryFn: () => api.account.getNutritionGoals(),
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.personalAccessTokens(),
      queryFn: () => api.account.listPersonalAccessTokens(),
    }),
    queryClient.prefetchQuery({
      queryKey: ['recipes', 'export-all'],
      queryFn: () => api.recipes.listAll(),
    }),
  ]);
  return null;
};
