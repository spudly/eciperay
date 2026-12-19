import {
  createApiClient,
  createEciperayClient,
  queryKeys,
  type ApiError,
} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import type {QueryClient} from '@tanstack/react-query';
import {redirect, type LoaderFunction} from 'react-router-dom';

/**
 * What the SSR entry hands route loaders for one request (#984):
 * the query client the render will dehydrate into the document, the
 * session resolved from the request cookie, and the API base URL in
 * the absolute form a server-side fetch needs. `statusCodeOverride`
 * is the loaders' channel back: a loader that learns the resource
 * state (e.g. the recipe API's 404) records the status the response
 * must carry, since the page itself renders the matching state.
 */
export type SsrLoaderContext = {
  apiBaseUrl: string;
  queryClient: QueryClient;
  session: Session | null;
  statusCodeOverride?: number;
};

/**
 * The API base URL as an absolute URL for server-side fetches: the
 * configured value is relative (`/api`) in the browser build, where
 * the document's origin supplies the rest; on the server the
 * request's origin completes it. An already-absolute value (the
 * test environment, a split deployment) passes through.
 */
export const absoluteApiBaseUrl = (
  origin: string,
  apiBaseUrl: string,
): string =>
  apiBaseUrl.startsWith('/') ? `${origin}${apiBaseUrl}` : apiBaseUrl;

/**
 * The recipe route's data loader (#984). In the browser there is no
 * loader context and the loader is a no-op — the page fetches as it
 * always has. On the server it supplies the render's data:
 *
 * - Prefetches the public recipe into the request's query client
 *   under the exact key the page reads (viewer-scoped, #877), plus —
 *   for a signed-in viewer — the authenticated recipe and the
 *   current user, so the served HTML is the settled page (owner,
 *   guest, or read-only) instead of a loading shell, and hydration
 *   reuses the same cache.
 * - Answers the canonical redirect itself when the requested slug
 *   is not the canonical one — including the bare-ID form, which
 *   has no slug at all — as a real redirect response, instead of
 *   serving 200 HTML at a non-canonical URL.
 * - Records the API's status on the loader context when the fetch
 *   fails (404 for a missing or private recipe, 403 for a denied
 *   share link), so the response carries it while the page renders
 *   its own not-found/unavailable state.
 *
 * Data goes through a request-scoped API client (the viewer's
 * access token as the bearer credential), never the browser
 * singleton — the server has no localStorage session to read.
 */
export const recipeSsrLoader: LoaderFunction = async ({
  params,
  request,
  context,
}) => {
  const ssrContext = context as SsrLoaderContext | undefined;
  if (!ssrContext) {
    return null;
  }
  const recipeId = params['id'] ?? '';
  const slug = params['slug'];
  const {searchParams} = new URL(request.url);
  const shareToken = searchParams.get('t') ?? undefined;
  const api = createEciperayClient(
    createApiClient({
      baseUrl: ssrContext.apiBaseUrl,
      getToken: () => Promise.resolve(ssrContext.session?.access_token ?? null),
    }),
  );
  const viewerKey = ssrContext.session?.user.id ?? 'anonymous';
  let canonicalPath: string | undefined;
  try {
    const data = await ssrContext.queryClient.fetchQuery({
      queryKey: [
        ...queryKeys.publicRecipe(recipeId, slug, shareToken),
        viewerKey,
      ],
      queryFn: () => api.recipes.getPublic(recipeId, {slug, shareToken}),
    });
    if (ssrContext.session) {
      const session = ssrContext.session;
      await Promise.allSettled([
        ssrContext.queryClient.fetchQuery({
          queryKey: queryKeys.recipe(recipeId),
          queryFn: () => api.recipes.get(recipeId, {shareToken}),
        }),
        ssrContext.queryClient.fetchQuery({
          queryKey: queryKeys.currentUser(session.user.id),
          queryFn: () => api.auth.me(),
        }),
      ]);
    }
    if (data.canonicalSlug !== slug) {
      const search = searchParams.toString();
      canonicalPath = `/recipe/${recipeId}/${data.canonicalSlug}${
        search ? `?${search}` : ''
      }`;
    }
  } catch (error) {
    const status = (error as ApiError).status;
    ssrContext.statusCodeOverride =
      typeof status === 'number' && status >= 400 ? status : 500;
  }
  if (canonicalPath) {
    throw redirect(canonicalPath);
  }
  return null;
};
