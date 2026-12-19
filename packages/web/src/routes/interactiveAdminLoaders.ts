import {queryKeys} from '@eciperay/client';
import type {LoaderFunction} from 'react-router-dom';

import {
  createSsrApi,
  recordFetchStatus,
  signedInSsrContext,
  type SignedInSsrContext,
} from './mealsPlansProfileLoaders.js';

/**
 * The interactive and admin routes' data loaders (#984 R4). Same
 * pattern as the R2/R3 loaders: in the browser each loader is a
 * no-op and the page fetches as before; on the server the shared
 * signed-in gate answers a session-less request with the handler's
 * redirect to /login, and a signed-in request prefetches only the
 * one or two queries the page needs to render its initial
 * form/state, under the exact keys the page already reads — so the
 * served HTML is the settled form and hydration reuses the cache.
 * No mutation-driven, picker/search, or drag-and-drop state is
 * prefetched: no server request carries that intent. No host was
 * converted to useSuspenseQuery under #984 (approved answer 1A):
 * the hosts gated on `isLoading`, which a prefetched cache settles
 * before the render. (#1229 tranche 1 later converted the tags and
 * admin data-quality hosts' reads to useSuspenseQuery; the
 * prefetched keys are unchanged, so the settled first paint is
 * unchanged.)
 */

/**
 * A primary fetch (the record a form edits) goes through
 * fetchQuery so a failure records its API status on the loader
 * context — the response carries the status (404 for a missing
 * record) while the page renders its own not-found/error state,
 * the way the R3 meal/plan loaders record theirs.
 */
const prefetchPrimary = async (
  ssrContext: SignedInSsrContext,
  queryKey: readonly unknown[],
  queryFn: () => Promise<unknown>,
): Promise<void> => {
  try {
    await ssrContext.queryClient.fetchQuery({queryKey, queryFn});
  } catch (error) {
    recordFetchStatus(ssrContext, error);
  }
};

/**
 * The shell-only loader for the routes whose value is the
 * interaction itself — the `/add/*` intake forms and `tweak-ai`:
 * they read no server query to render their initial form/state
 * (the add forms start empty; tweak-ai restores its session from
 * browser-local storage no server request carries), so there is
 * nothing to prefetch. The loader still runs the signed-in gate,
 * so a session-less server request is answered by the handler
 * with the login redirect instead of an empty document.
 */
export const shellOnlySsrLoader: LoaderFunction = ({context}) => {
  signedInSsrContext(context);
  return Promise.resolve(null);
};

/**
 * The `/recipes/:recipeId/edit` route's loader: prefetches the
 * recipe being edited, the form's only initial query.
 */
export const recipeEditSsrLoader: LoaderFunction = async ({
  params,
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const recipeId = params['recipeId'] ?? '';
  await prefetchPrimary(ssrContext, queryKeys.recipe(recipeId), () =>
    api.recipes.get(recipeId),
  );
  return null;
};

/**
 * The `/import/review/:recipeId` route's loader: prefetches the
 * imported recipe under review — the review form's initial query,
 * under the same key and fetch as the edit form's.
 */
export const importReviewSsrLoader: LoaderFunction = async ({
  params,
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const recipeId = params['recipeId'] ?? '';
  await prefetchPrimary(ssrContext, queryKeys.recipe(recipeId), () =>
    api.recipes.get(recipeId),
  );
  return null;
};

/**
 * The `/recipes/:recipeId/versions/:versionId/edit` route's
 * loader: prefetches the version being edited, plus its parent
 * version when the loaded version derives from one — the form
 * reads the parent under its own key for the derived-from context.
 * The parent fetch is a secondary prefetch (allSettled-style
 * tolerance): only the edited version's failure records a status.
 */
export const versionEditSsrLoader: LoaderFunction = async ({
  params,
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const recipeId = params['recipeId'] ?? '';
  const versionId = params['versionId'] ?? '';
  let version: Awaited<ReturnType<typeof api.versions.get>> | undefined;
  try {
    version = await ssrContext.queryClient.fetchQuery({
      queryKey: queryKeys.version(recipeId, versionId),
      queryFn: () => api.versions.get(recipeId, versionId),
    });
  } catch (error) {
    recordFetchStatus(ssrContext, error);
  }
  const parentVersionId = version?.derivedFromVersionId ?? '';
  if (parentVersionId.length > 0) {
    await Promise.allSettled([
      ssrContext.queryClient.prefetchQuery({
        queryKey: queryKeys.version(recipeId, parentVersionId),
        queryFn: () => api.versions.get(recipeId, parentVersionId),
      }),
    ]);
  }
  return null;
};

/**
 * The `/meals/:mealId/edit` route's loader: prefetches the meal
 * the form hydrates from. (The create form at `/meals/new` reads
 * no server query for its initial state and uses the shell-only
 * loader; the form's recipe search is intent-gated and keeps
 * fetching on the client.)
 */
export const mealEditSsrLoader: LoaderFunction = async ({
  params,
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  const mealId = params['mealId'] ?? '';
  await prefetchPrimary(ssrContext, queryKeys.meal(mealId), () =>
    api.meals.get(mealId),
  );
  return null;
};

/**
 * The meal-plan form routes' loader (`/meal-plans/new` and
 * `/meal-plans/:planId/edit`): the form always reads the meals
 * list for its entry picker, and the edit form also reads the
 * plan it hydrates from — both are prefetched (the plan through
 * the status-recording primary fetch, the list tolerated). The
 * form's recipe search is intent-gated and is NOT prefetched.
 */
export const mealPlanEditSsrLoader: LoaderFunction = async ({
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
  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.meals(),
      queryFn: () => api.meals.list(),
    }),
    ...(planId.length > 0
      ? [
          prefetchPrimary(ssrContext, queryKeys.mealPlan(planId), () =>
            api.mealPlans.get(planId),
          ),
        ]
      : []),
  ]);
  return null;
};

/**
 * The admin routes' shared prefetch: AdminGuard reads the current
 * user (its isAdmin verdict) under the account-scoped key, so
 * every admin route's settled shell starts from that query.
 * Failures are tolerated — the guard renders its own error state
 * when /auth/me fails, prefetched or not.
 */
const prefetchCurrentUser = async (
  ssrContext: SignedInSsrContext,
): Promise<void> => {
  const api = createSsrApi(ssrContext);
  await Promise.allSettled([
    ssrContext.queryClient.prefetchQuery({
      queryKey: queryKeys.currentUser(ssrContext.session.user.id),
      queryFn: () => api.auth.me(),
    }),
  ]);
};

/**
 * The `/admin` landing route's loader: the landing page itself is
 * static section links, so the guard's current-user query is the
 * only prefetch.
 */
export const adminLandingSsrLoader: LoaderFunction = async ({context}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  await prefetchCurrentUser(ssrContext);
  return null;
};

/**
 * The `/tags` route's loader: the guard's current-user query plus
 * the tags list the management page renders. Tag mutations and
 * their invalidations stay client-side.
 */
export const tagsSsrLoader: LoaderFunction = async ({context}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  await Promise.allSettled([
    prefetchCurrentUser(ssrContext),
    ssrContext.queryClient.prefetchQuery({
      queryKey: queryKeys.tags(),
      queryFn: () => api.tags.list(),
    }),
  ]);
  return null;
};

/**
 * The `/admin/data-quality` route's loader: the guard's
 * current-user query plus the data-quality queue the page works.
 */
export const adminDataQualitySsrLoader: LoaderFunction = async ({
  context,
}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  await Promise.allSettled([
    prefetchCurrentUser(ssrContext),
    ssrContext.queryClient.prefetchQuery({
      queryKey: queryKeys.adminDataQuality(),
      queryFn: () => api.admin.dataQuality(),
    }),
  ]);
  return null;
};

/**
 * The `/admin/users` route's loader: the guard's current-user
 * query (the host reads the same key itself) plus the users list
 * at the page size the host requests.
 */
export const adminUsersSsrLoader: LoaderFunction = async ({context}) => {
  const ssrContext = signedInSsrContext(context);
  if (!ssrContext) {
    return null;
  }
  const api = createSsrApi(ssrContext);
  await Promise.allSettled([
    prefetchCurrentUser(ssrContext),
    ssrContext.queryClient.prefetchQuery({
      queryKey: queryKeys.adminUsers(),
      queryFn: () => api.admin.users({pageSize: 1000}),
    }),
  ]);
  return null;
};
