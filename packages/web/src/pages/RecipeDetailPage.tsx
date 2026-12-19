/* eslint-disable max-lines -- unified recipe host: both routes' fetch paths, viewer-mode derivation, and state mapping */
import {
  buildRecipePath,
  buildRecipePermalink,
  mergeVersionIntoRecipe,
  queryKeys,
  RecipeDetailPage as DsRecipeDetailPage,
  recipeImageRefetchInterval,
  recipeSlugFor,
  recordRecipeView,
  useAnalyticsLogger,
  useAuth,
  useRecipeImagePending,
} from '@eciperay/client';
import type {
  PublicRecipeDetail,
  RecipeDetail,
  RecipeRatingSummary,
} from '@eciperay/types';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Navigate,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';

import {AppShell} from '../components/AppShell.js';
import {RecipePageHead} from '../components/RecipePageHead.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';
import {useDocumentOrigin} from '../lib/documentOrigin.js';
import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage.js';

import {RecipeDetailHost} from './RecipeDetailHost.js';
import {RecipeGuestHost} from './RecipeGuestHost.js';

/**
 * The ONE recipe page host (#649 tranche 2): the single recipe
 * route — the canonical permalink `/recipe/:id/:slug?` — renders
 * this component, and it renders the design system's single
 * RecipeDetailPage for every viewer. (The app path
 * `/recipes/:recipeId[/:slug]` only redirects to the canonical
 * route; it is not a second rendering route, #984.) What
 * changes with auth and access is only the form and the actions:
 *
 * - Owner → the owner form (RecipeDetailHost: edit, versions, sharing,
 *   delete, tweak, history, nutrition).
 * - Signed-in non-owner (public recipe, or one shared with them —
 *   including a share grant or the `t` share token, which the
 *   authenticated fetch now carries so a signed-in viewer following a
 *   public link stays on the recipe with the signed-in treatment
 *   instead of bouncing through sign-in or 404ing) → the guest form's
 *   signed-in variant (RecipeGuestHost: save-a-copy, ratings, comments
 *   where access allows).
 * - Signed-out → the guest form's signed-out variant (read-only recipe,
 *   sign-in CTA, no actions), loaded through the public fetch.
 * - No access (a private recipe the viewer cannot access, or a missing
 *   recipe) → the DS page's notFound / unavailable treatment on the
 *   public route, keyed only off the fetch result (the server withholds
 *   private recipe data, so nothing leaks); on the app route the same
 *   fetch result renders the route's not-found view, as before.
 *
 * Canonical/SEO is unchanged: RecipePageHead and the canonical link
 * keep pointing at `/recipe/:id/:slug` (the sitemap does too), and both
 * routes serve this page with no redirects added — the only redirects
 * are the pre-existing slug-canonical ones, which keep each route
 * family's own URL shape.
 */
const UnifiedRecipePage = ({publicRoute}: {publicRoute: boolean}) => {
  const params = useParams();
  // The route entry below sets publicRoute only when the `id` param
  // is present, so the public arm needs no fallback for it.
  const recipeId = publicRoute ? params['id']! : (params['recipeId'] ?? '');
  const slug = params['slug'];
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const shareToken = searchParams.get('t') ?? undefined;
  const origin = useDocumentOrigin();
  const {session} = useAuth();
  const logger = useAnalyticsLogger();
  const [servings, setServings] = useState<number | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    () => searchParams.get('versionId'),
  );
  const queryClient = useQueryClient();

  const invalidateRecentlyViewed = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.recipes('home-recently-viewed'),
    });
  }, [queryClient]);

  useEffect(() => {
    if (!recipeId || !session) {
      return;
    }
    void recordRecipeView(recipeViewHistoryStorage, recipeId).then(() => {
      invalidateRecentlyViewed();
    });
  }, [recipeId, session, invalidateRecentlyViewed]);

  // The public response is viewer-relative — it carries
  // `viewerIsOwner` only when the request presented the viewer's
  // token — so its cache key carries the viewer (#877). On a cold
  // load this fetch fires before the session has been restored,
  // leaves with no bearer token, and comes back as the anonymous
  // view; under a viewer-independent key that tokenless response
  // stayed cached and kept serving the guest view after sign-in
  // resolved, so the owner silently got the guest form. Scoping
  // the key to the viewer makes the anonymous response unreachable
  // for a signed-in viewer: when the session arrives, the fetch
  // runs again with the token attached. (The authenticated fetch
  // needs no scoping: it only ever runs with a session present.)
  const viewerKey = session?.user.id ?? 'anonymous';
  const publicQuery = useQuery({
    queryKey: [
      ...queryKeys.publicRecipe(recipeId, slug, shareToken),
      viewerKey,
    ],
    queryFn: () =>
      eciperay.recipes.getPublic(recipeId, {slug, shareToken}),
    enabled: publicRoute && recipeId.length > 0,
    retry: false,
    // #879: while the recipe's auto-generated image may still be in
    // flight, re-check on the poll interval; the helper returns false
    // (no polling) once the image arrives or the window expires.
    refetchInterval: query =>
      recipeImageRefetchInterval(query.state.data?.recipe),
  });

  // The authenticated fetch (tranche 1 made it honor share grants and
  // share tokens server-side): a signed-in viewer's path on both
  // routes. Its result is what decides owner vs signed-in non-owner —
  // never a client-side guess.
  const authedQuery = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId, {shareToken}),
    enabled: recipeId.length > 0 && Boolean(session),
    // #879: poll for the auto-generated image while it may be in
    // flight (see the public query's note above).
    refetchInterval: query => recipeImageRefetchInterval(query.state.data),
  });

  // Ownership is decided against the APP user id, never the
  // session's (#877): a recipe's `userId` is a `users.id`, while
  // `session.user.id` is the Supabase auth uid (`users.supabase_uid`)
  // — two different UUIDs for the same account, so comparing the
  // recipe's owner to the session id judged every owner a non-owner
  // and the page settled on the guest form. GET /auth/me returns the
  // app id as its User `id`; the shell already runs this query under
  // the same key, so this usually reads a warm cache.
  const currentUserQuery = useQuery({
    queryKey: queryKeys.currentUser(session?.user.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
    enabled: Boolean(session),
  });
  const currentUserId = currentUserQuery.data?.id;

  // Owner upgrade from the public response (#825): the public fetch
  // carries the viewer's token, and the server flags the response
  // `viewerIsOwner` when that viewer owns the recipe. The public
  // payload deliberately carries no owner identifier, so the owner
  // form's recipe is completed with the viewer's app user id from
  // /auth/me (and the response's rating summary, which the owner
  // host reads off the recipe). This path matters when the
  // authenticated fetch did not produce the recipe — a transient
  // auth/API failure settles it with no data, and without this
  // signal the owner silently fell back to the guest form on the
  // public route: the guest host has no owner awareness of its own
  // and renders the guest composition for whoever it is fed.
  const publicOwnerRecipe = useMemo<RecipeDetail & RecipeRatingSummary | null>(
    () => {
      if (!session || !currentUserId || !publicQuery.data?.viewerIsOwner) {
        return null;
      }
      const {recipe, communityRating, viewerRating, viewerRatingIsStale} =
        publicQuery.data;
      return {
        ...recipe,
        userId: currentUserId,
        communityRating,
        viewerRating,
        viewerRatingIsStale,
      };
    },
    [session, currentUserId, publicQuery.data],
  );

  const authedRecipe = authedQuery.data ?? publicOwnerRecipe ?? undefined;
  const isOwner =
    session !== null &&
    session !== undefined &&
    authedRecipe !== undefined &&
    currentUserId !== undefined &&
    authedRecipe.userId === currentUserId;

  // The authenticated fetch's failure modes split in two (#885). A
  // 404 is an answer — this viewer has no authenticated access — and
  // the public fetch governs, exactly as before. Any other failure
  // (the token read throwing in the client, a transient 5xx) is NO
  // answer: the page cannot decide owner vs guest, and settling on
  // the guest form from the public data is how the #877 incident
  // presented. `authDecisionFailed` marks that second mode when it
  // leaves the page with no authenticated recipe at all (the #825
  // public-response rescue still wins when it produces one).
  const authedError = authedQuery.error;
  const authedErrorIsNotFound =
    authedError instanceof Error &&
    (authedError.message === 'Recipe not found' ||
      authedError.message.startsWith('API error 404'));
  const authDecisionFailed =
    session !== null &&
    session !== undefined &&
    authedQuery.isError &&
    !authedErrorIsNotFound &&
    authedRecipe === undefined;

  // #885 telemetry: the incident was undiagnosable because no signal
  // distinguished this path from a failed session restore (logged in
  // AuthProvider as `auth.session_restore_failed`). Record the page's
  // auth decision whenever it lands here, once per failure episode.
  useEffect(() => {
    if (!authDecisionFailed) {
      return;
    }
    logger.warn('recipe_detail.authed_fetch_failed', {
      route: publicRoute ? 'public' : 'app',
      error_name:
        authedError instanceof Error ? authedError.name : 'UnknownError',
    });
  }, [authDecisionFailed, authedError, logger, publicRoute]);

  // A session that arrives or changes after the authenticated fetch
  // failed re-runs it: the failure may have been the old session's
  // token read, and the new session's token is a different read.
  const sessionUserId = session?.user.id;
  const previousSessionUserId = useRef(sessionUserId);
  useEffect(() => {
    if (previousSessionUserId.current === sessionUserId) {
      return;
    }
    previousSessionUserId.current = sessionUserId;
    if (sessionUserId && authedQuery.isError) {
      void queryClient.refetchQueries({
        queryKey: queryKeys.recipe(recipeId),
      });
    }
  }, [sessionUserId, authedQuery.isError, queryClient, recipeId]);

  const retryAuthDecision = useCallback(() => {
    void authedQuery.refetch();
    void publicQuery.refetch();
  }, [authedQuery, publicQuery]);

  const activeVersionId = selectedVersionId ?? authedRecipe?.versionId ?? '';

  const {data: versions = []} = useQuery({
    queryKey: queryKeys.versions(recipeId),
    queryFn: () => eciperay.versions.list(recipeId),
    enabled: recipeId.length > 0 && isOwner,
  });

  const viewingAlternateVersion =
    authedRecipe !== undefined && activeVersionId !== authedRecipe.versionId;

  const {data: versionDetail} = useQuery({
    queryKey: queryKeys.version(recipeId, activeVersionId),
    queryFn: () => eciperay.versions.get(recipeId, activeVersionId),
    enabled: recipeId.length > 0 && viewingAlternateVersion,
  });

  const displayRecipe = useMemo(() => {
    if (!authedRecipe) {
      return null;
    }
    if (viewingAlternateVersion && versionDetail) {
      return mergeVersionIntoRecipe(authedRecipe, versionDetail);
    }
    return authedRecipe;
  }, [authedRecipe, viewingAlternateVersion, versionDetail]);

  // #879: the image-pending state the detail hosts pass to the DS
  // page (its skeleton hero). The displayed recipe governs when there
  // is one; on the public route before sign-in resolves, the public
  // recipe does. The hook clears the state itself when the generation
  // window expires, and the queries above stop polling then too.
  const isImagePending = useRecipeImagePending(
    displayRecipe ?? publicQuery.data?.recipe ?? null,
  );

  useEffect(() => {
    setServings(null);
  }, [activeVersionId]);

  useEffect(() => {
    const versionId = searchParams.get('versionId');
    if (!versionId || !recipeId) {
      return;
    }
    setSelectedVersionId(versionId);
    const next = new URLSearchParams(searchParams);
    next.delete('versionId');
    setSearchParams(next, {replace: true});
  }, [recipeId, searchParams, setSearchParams]);

  // The public route renders every state inside the one AppShell
  // (#620); the app route's shell comes from the router layout.
  const wrapPublic = (content: ReactNode) =>
    publicRoute ? <AppShell>{content}</AppShell> : content;

  const dsState = (state: 'loading' | 'notFound' | 'unavailable') =>
    wrapPublic(<DsRecipeDetailPage state={state} />);

  // No recipe id: nothing can load, so it reads as not found rather
  // than a disabled query's endless pending state. Only the app
  // route can land here — the entry sets publicRoute only when the
  // `id` param is present (and router params are never empty), so
  // the public arm always has an id. A bare-ID public URL (no slug)
  // loads by ID and canonicalizes to the slugged URL below once
  // the recipe resolves.
  if (!recipeId) {
    return <RouteErrorView isNotFound />;
  }

  if (publicRoute) {
    // Slug-canonical redirect (from the retired public host): the
    // public response names the canonical slug; any URL whose slug
    // differs replaces to it — a stale slug AND the bare-ID form
    // (no slug at all: the response's slugMismatch flag only covers
    // a supplied-but-wrong slug, so comparing the canonical slug
    // against the route slug directly is what canonicalizes bare
    // IDs, #984) — preserving the share token and any other query
    // params.
    if (publicQuery.data && publicQuery.data.canonicalSlug !== slug) {
      const nextParams = new URLSearchParams(searchParams);
      const query = nextParams.toString();
      return (
        <Navigate
          to={`/recipe/${recipeId}/${publicQuery.data.canonicalSlug}${query ? `?${query}` : ''}`}
          replace
        />
      );
    }
    // With an authenticated recipe in hand its stored slug is the
    // canonical one (the public query may still be in flight).
    if (authedRecipe && !publicQuery.data && slug !== recipeSlugFor(authedRecipe)) {
      const nextParams = new URLSearchParams(searchParams);
      const query = nextParams.toString();
      return (
        <Navigate
          to={`/recipe/${recipeId}/${recipeSlugFor(authedRecipe)}${query ? `?${query}` : ''}`}
          replace
        />
      );
    }
  } else if (authedRecipe && slug !== recipeSlugFor(authedRecipe)) {
    // Canonicalization (#419), as before on the app route: a bare-ID
    // URL or a wrong/stale slug replaces to the canonical slugged URL.
    return (
      <Navigate
        replace
        to={`${buildRecipePath(authedRecipe)}${location.search}`}
      />
    );
  }

  const headRecipe: PublicRecipeDetail | null = publicQuery.data
    ? publicQuery.data.recipe
    : authedRecipe
      ? (() => {
          const {userId: _userId, ...rest} = authedRecipe;
          return {...rest, authorDisplayName: null};
        })()
      : null;
  const headSlug = headRecipe
    ? (publicQuery.data?.canonicalSlug ?? recipeSlugFor(headRecipe))
    : null;
  const head = publicRoute && headRecipe && headSlug ? (
    <RecipePageHead
      recipe={headRecipe}
      canonicalUrl={buildRecipePermalink(origin, {
        id: headRecipe.id,
        slug: headSlug,
      })}
      communityRating={
        publicQuery.data?.communityRating ?? authedRecipe?.communityRating ?? null
      }
    />
  ) : null;

  const withHead = (content: ReactNode) => (
    <>
      {head}
      {wrapPublic(content)}
    </>
  );

  // Loading: the fetch that will decide this viewer's treatment is
  // still in flight. A signed-in viewer's public data alone never
  // settles the treatment (they may be the owner), so the
  // authenticated fetch decides for them; a signed-out viewer settles
  // on the public fetch (the app route's AuthGuard has already
  // resolved auth before this page renders there). A signed-in owner
  // whose public response already carries the ownership flag needs
  // no wait for the authenticated fetch either: the owner form
  // renders from the public data (#825). The /auth/me lookup is part
  // of the decision too (#877): until the app user id resolves, a
  // signed-in viewer must not settle on the guest form, because the
  // ownership comparison cannot be made yet.
  const decidingPending = session
    ? (authedQuery.isPending || currentUserQuery.isPending) &&
      !publicOwnerRecipe
    : publicRoute
      ? publicQuery.isLoading
      : authedQuery.isPending && !authedRecipe;
  if (decidingPending) {
    // #667: the app route renders the DS page's loading state directly
    // too — dsState wraps it in the AppShell only on the public route;
    // the app route's shell comes from the router layout.
    return dsState('loading');
  }

  // App route only: a settled 404 from the authenticated fetch wins
  // over a cached recipe (a recipe deleted elsewhere must not keep
  // rendering from cache) — checked before any branch that would
  // render the cached data. On the public route the public fetch
  // governs instead.
  if (!publicRoute && authedErrorIsNotFound) {
    return <RouteErrorView isNotFound />;
  }

  // Owner: the full owner form, with versions and every action.
  if (isOwner && authedRecipe && displayRecipe) {
    const currentServings = servings ?? displayRecipe.servings;
    return withHead(
      <RecipeDetailHost
        recipe={authedRecipe}
        displayRecipe={displayRecipe}
        isImagePending={isImagePending}
        versions={versions}
        onSelectVersion={setSelectedVersionId}
        currentServings={currentServings}
        scaleFactor={currentServings / displayRecipe.servings}
        onServingsChange={setServings}
      />,
    );
  }

  // Signed-in non-owner with access (the authenticated fetch succeeded
  // for a recipe they do not own): the guest form's signed-in variant,
  // fed by the authenticated data.
  if (session && authedRecipe) {
    return withHead(
      <RecipeGuestHost
        key={authedRecipe.id}
        recipe={authedRecipe}
        isImagePending={isImagePending}
        communityRating={authedRecipe.communityRating}
        viewerRating={authedRecipe.viewerRating}
        viewerRatingIsStale={authedRecipe.viewerRatingIsStale}
        shareToken={shareToken}
        slug={slug}
        publicList={publicRoute}
      />,
    );
  }

  if (publicRoute) {
    // #885: a signed-in viewer whose authenticated fetch failed with
    // no answer (authDecisionFailed) must not silently settle on the
    // guest form below — the page cannot tell whether they own this
    // recipe. Show a recoverable error with a retry instead. (While
    // the public fetch is still in flight, the loading state below
    // stands; a signed-out viewer never reaches this branch, and a
    // 404 from the authenticated fetch still lets the public data
    // govern.)
    if (authDecisionFailed && !publicQuery.isLoading) {
      return withHead(
        <RouteErrorView
          isNotFound={false}
          action={{label: 'Try again', onPress: retryAuthDecision}}
        />,
      );
    }
    // Signed-out (or a signed-in viewer the authenticated fetch could
    // not serve but the public fetch can): the guest form fed by the
    // public data, in the variant the viewer's auth state selects.
    if (publicQuery.data?.recipe) {
      const data = publicQuery.data;
      return withHead(
        <RecipeGuestHost
          key={data.recipe.id}
          recipe={data.recipe}
          isImagePending={isImagePending}
          communityRating={data.communityRating}
          viewerRating={data.viewerRating}
          viewerRatingIsStale={data.viewerRatingIsStale}
          shareToken={shareToken}
          slug={slug}
          publicList
        />,
      );
    }
    if (publicQuery.isLoading) {
      return dsState('loading');
    }
    // No-access / missing, keyed off the fetch result only: an access
    // denial renders the unavailable treatment; anything else (404, a
    // settled query with no data) renders not found.
    if (publicQuery.error) {
      const message =
        publicQuery.error instanceof Error
          ? publicQuery.error.message
          : 'Unknown error';
      return dsState(
        message.toLowerCase().includes('denied') ? 'unavailable' : 'notFound',
      );
    }
    return dsState('notFound');
  }

  // App route, signed-in, no recipe: the authenticated fetch's result
  // decides, exactly as the pre-unification page behaved. (The 404
  // case is already handled by the app-route check above, which
  // returns before the owner/guest branches.)
  const error = authedQuery.error;
  if (!authedQuery.isPending && !authedRecipe) {
    return (
      <RouteErrorView
        isNotFound={!error}
        action={
          error && !authedErrorIsNotFound
            ? {label: 'Try again', onPress: retryAuthDecision}
            : undefined
        }
      />
    );
  }
  return <DsRecipeDetailPage state="loading" />;
};

/**
 * Route entry for the one recipe route: the canonical permalink
 * (`/recipe/:id/:slug?`, outside the app layout, so the unified
 * page supplies its own shell) renders the one unified host above.
 */
export const RecipeDetailPage = () => {
  const params = useParams();
  const publicRoute = params['id'] !== undefined;
  const routeId = publicRoute ? params['id'] : params['recipeId'];
  return (
    <UnifiedRecipePage
      key={`${publicRoute ? 'public' : 'app'}:${routeId ?? ''}`}
      publicRoute={publicRoute}
    />
  );
};
