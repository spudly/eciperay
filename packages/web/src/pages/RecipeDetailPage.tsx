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
  RecipeVersionSummary,
} from '@eciperay/types';
import type {Session} from '@supabase/supabase-js';
import {
  QueryErrorResetBoundary,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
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
import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RecipePageHead} from '../components/RecipePageHead.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';
import {useDocumentOrigin} from '../lib/documentOrigin.js';
import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage.js';

import {useSuspenseWake} from '../lib/useSuspenseWake.js';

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
 *
 * Suspense conversion (#1229 final tranche): every read below is a
 * `useSuspenseQuery` in its own content component under its own
 * Suspense + QueryErrorBoundary pair — per section, never one
 * page-level boundary in effect. The old queries were gated (the
 * public fetch on the public route, the authenticated fetch and the
 * /auth/me lookup on a session, the versions fetch on ownership,
 * the version-detail fetch on viewing an alternate version), and a
 * suspense query has no `enabled` flag, so each gate is
 * restructured, not swapped: the host renders a read's content
 * component only when its gate holds (a conditionally rendered
 * child), so the hook itself is ungated. The decision component
 * below receives each read's settled value — or, from a boundary
 * fallback, its thrown error — and runs the exact decision the
 * plain queries fed before: a fetch failure is an input to the
 * decision (the authenticated fetch's 404-vs-error discrimination,
 * #885), not a page-level crash, so the boundaries' fallbacks
 * render the decision with the error in hand instead of an error
 * view of their own. While a read is in flight its layer's Suspense
 * fallback is the DS page's loading state, which is what the old
 * deciding-pending gate presented. The three decision fetches
 * still start in parallel, as they did as sibling hooks: the host
 * prefetches them into the cache on mount, and the suspense reads
 * consume the same cache entries (the SSR loader prefetches the
 * same keys, so a server render is settled before hydration).
 */

/**
 * The decision fetches' settled values, carried down the layer
 * stack by context (#1229 restructure): each layer below is a
 * stable real component that provides its read's settled value —
 * or, from its boundary fallback, its thrown error — into this
 * context, and the decision component at the bottom reads the
 * accumulated values. The layer tree's structure never changes
 * with the session or the route: gates live inside the layers, so
 * a session arriving mid-load never reparents a suspended layer
 * (the render-prop chain it replaces lost a suspended layer's
 * wake-up exactly there — its query settled with no live observer
 * and the page stayed on the loading fallback until a rerender).
 */
type RecipeLayerData = {
  currentUserId?: string;
  publicData?: PublicRecipeData;
  publicError?: Error | null;
  authedData?: AuthedRecipeData;
  authedError?: Error | null;
};

const RecipeLayerContext = createContext<RecipeLayerData>({});

type PublicRecipeData = Awaited<
  ReturnType<typeof eciperay.recipes.getPublic>
>;
type AuthedRecipeData = Awaited<ReturnType<typeof eciperay.recipes.get>>;
type VersionDetailData = Awaited<
  ReturnType<typeof eciperay.versions.get>
>;

/**
 * The public recipe read: the signed-out viewer's recipe and, for
 * every viewer, the canonical slug, the document head, and the
 * owner-upgrade signal (#825). Converted to `useSuspenseQuery`
 * with its pre-conversion options unchanged — no retries (a 404 is
 * an answer, not a transient failure) and the #879 image polling
 * interval, which a suspense query keeps applying on background
 * refetches once it has data.
 */
const PublicRecipeContent = ({
  recipeId,
  slug,
  shareToken,
  viewerKey,
  children,
}: {
  recipeId: string;
  slug?: string;
  shareToken?: string;
  viewerKey: string;
  children: ReactNode;
}) => {
  const parent = useContext(RecipeLayerContext);
  const {data} = useSuspenseQuery({
    queryKey: [
      ...queryKeys.publicRecipe(recipeId, slug, shareToken),
      viewerKey,
    ],
    queryFn: () =>
      eciperay.recipes.getPublic(recipeId, {slug, shareToken}),
    retry: false,
    // #879: while the recipe's auto-generated image may still be in
    // flight, re-check on the poll interval; the helper returns false
    // (no polling) once the image arrives or the window expires.
    refetchInterval: query =>
      recipeImageRefetchInterval(query.state.data?.recipe),
  });

  return (
    <RecipeLayerContext.Provider value={{...parent, publicData: data}}>
      {children}
    </RecipeLayerContext.Provider>
  );
};

/**
 * The authenticated recipe read: a signed-in viewer's path on both
 * routes, whose result decides owner vs signed-in non-owner.
 *
 * This read is NOT a `useSuspenseQuery` (#1229 restructure): its
 * failure is an input to the decision below (the 404-vs-error
 * discrimination, #885), not an error view, and a suspense throw
 * to the layer's error boundary made React log the caught error
 * on every settle — the test suite's fail-on-console.error guard
 * trips on that log even though the page renders correctly. So
 * this layer reads with a plain `useQuery` and suspends manually:
 * while the fetch is pending it throws the in-flight `fetchQuery`
 * promise (its rejection swallowed, so React retries the render
 * instead of propagating an error to the boundary), and once the
 * query settles it renders the provider with the data — or, on
 * error, with `authedError` from the query state and no data, so
 * the decision runs with the error in hand and its retry is the
 * plain refetch path. The layer's wake now also fires on error
 * settles (see AuthedLayer), because a component that suspended
 * before committing has no live observer to receive that ping.
 * The #879 image polling interval is unchanged.
 */
const AuthedRecipeContent = ({
  recipeId,
  shareToken,
  children,
}: {
  recipeId: string;
  shareToken?: string;
  children: ReactNode;
}) => {
  const parent = useContext(RecipeLayerContext);
  const queryClient = useQueryClient();
  const queryFn = () => eciperay.recipes.get(recipeId, {shareToken});
  const {data, error, status} = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn,
    // #879: poll for the auto-generated image while it may be in
    // flight (see the public query's note above).
    refetchInterval: query => recipeImageRefetchInterval(query.state.data),
  });

  if (status === 'pending') {
    // Suspend on the in-flight fetch; swallow its rejection so the
    // retry render reads the settled error from the query state
    // above instead of the boundary catching (and React logging) it.
    throw queryClient
      .fetchQuery({queryKey: queryKeys.recipe(recipeId), queryFn})
      .then(
        () => undefined,
        () => undefined,
      );
  }

  return (
    <RecipeLayerContext.Provider
      value={{...parent, authedData: data, authedError: error}}
    >
      {children}
    </RecipeLayerContext.Provider>
  );
};

/**
 * The current-user read: GET /auth/me, whose app user id the
 * ownership decision compares the recipe's owner against (#877).
 * Converted to `useSuspenseQuery`; the shell already runs this
 * query under the same key, so this usually reads a warm cache.
 */
const CurrentUserContent = ({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) => {
  const parent = useContext(RecipeLayerContext);
  const {data} = useSuspenseQuery({
    queryKey: queryKeys.currentUser(userId),
    queryFn: () => eciperay.auth.me(),
  });

  return (
    <RecipeLayerContext.Provider
      value={{...parent, currentUserId: data?.id}}
    >
      {children}
    </RecipeLayerContext.Provider>
  );
};

/** The owner layers' settled values: the version list and the
 * alternate version's detail, carried by context like the
 * decision layers above. */
type OwnerLayerData = {
  versions: RecipeVersionSummary[];
  versionDetail?: VersionDetailData;
};

const OwnerLayerContext = createContext<OwnerLayerData>({versions: []});

/**
 * The version-history read: the owner's version list, converted to
 * `useSuspenseQuery`. The old query was gated on ownership, so the
 * decision renders this content component only for the owner (a
 * conditionally rendered child) and the hook itself is ungated.
 */
const VersionsContent = ({
  recipeId,
  children,
}: {
  recipeId: string;
  children: ReactNode;
}) => {
  const parent = useContext(OwnerLayerContext);
  const {data} = useSuspenseQuery({
    queryKey: queryKeys.versions(recipeId),
    queryFn: () => eciperay.versions.list(recipeId),
  });

  return (
    <OwnerLayerContext.Provider value={{...parent, versions: data}}>
      {children}
    </OwnerLayerContext.Provider>
  );
};

/**
 * The alternate-version read: the selected non-current version's
 * detail, converted to `useSuspenseQuery`. The old query was gated
 * on viewing an alternate version, so the decision renders this
 * content component only then (a conditionally rendered child) and
 * the hook itself is ungated.
 */
const VersionDetailContent = ({
  recipeId,
  versionId,
  children,
}: {
  recipeId: string;
  versionId: string;
  children: ReactNode;
}) => {
  const parent = useContext(OwnerLayerContext);
  const {data} = useSuspenseQuery({
    queryKey: queryKeys.version(recipeId, versionId),
    queryFn: () => eciperay.versions.get(recipeId, versionId),
  });

  return (
    <OwnerLayerContext.Provider value={{...parent, versionDetail: data}}>
      {children}
    </OwnerLayerContext.Provider>
  );
};

/**
 * The owner form, once the decision has settled on it: the owner
 * host fed by the (possibly version-merged) displayed recipe. Its
 * own component so the #879 image-pending hook runs against the
 * displayed recipe the version layers settled on.
 */
const OwnerRecipeSection = ({
  recipe,
  displayRecipe,
  versions,
  publicRecipe,
  servings,
  onServingsChange,
  onSelectVersion,
}: {
  recipe: RecipeDetail;
  displayRecipe: RecipeDetail;
  versions: RecipeVersionSummary[];
  publicRecipe: PublicRecipeDetail | null;
  servings: number | null;
  onServingsChange: (servings: number | null) => void;
  onSelectVersion: (versionId: string) => void;
}) => {
  // #879: the image-pending state the detail hosts pass to the DS
  // page (its skeleton hero). The displayed recipe governs when there
  // is one; on the public route before sign-in resolves, the public
  // recipe does. The hook clears the state itself when the generation
  // window expires, and the queries above stop polling then too.
  const isImagePending = useRecipeImagePending(
    displayRecipe ?? publicRecipe ?? null,
  );
  const currentServings = servings ?? displayRecipe.servings;
  return (
    <RecipeDetailHost
      recipe={recipe}
      displayRecipe={displayRecipe}
      isImagePending={isImagePending}
      versions={versions}
      onSelectVersion={onSelectVersion}
      currentServings={currentServings}
      scaleFactor={currentServings / displayRecipe.servings}
      onServingsChange={onServingsChange}
    />
  );
};


/**
 * The current-user layer: a stable real component whose position
 * in the tree never changes. Without a session it is a pass-through
 * (the old query's gate, kept inside the layer); with one, its
 * content component suspends under this layer's own Suspense +
 * error boundary pair. Until the app user id resolves, a signed-in
 * viewer must not settle on the guest form, because the ownership
 * comparison cannot be made yet (#877) — so the Suspense fallback
 * is the loading state, as the old deciding-pending gate
 * presented. A failed lookup settles the decision with no user id,
 * as the old failed query did (the error fallback below).
 */
const CurrentUserLayer = ({
  userId,
  loadingFallback,
  children,
}: {
  userId?: string;
  loadingFallback: ReactNode;
  children: ReactNode;
}) => {
  const parent = useContext(RecipeLayerContext);
  const wakeKey = useSuspenseWake(userId ? queryKeys.currentUser(userId) : undefined);
  if (!userId) {
    return <>{children}</>;
  }
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={() => (
            <RecipeLayerContext.Provider
              value={{...parent, currentUserId: undefined}}
            >
              {children}
            </RecipeLayerContext.Provider>
          )}
        >
          <Suspense key={wakeKey} fallback={loadingFallback}>
            <CurrentUserContent userId={userId}>{children}</CurrentUserContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/**
 * The public layer: rendered only on the public route (the old
 * query's gate, kept inside the layer as its `enabled` prop). Its
 * boundary's fallback settles the rest of the decision with the
 * thrown error in hand — an authenticated recipe in hand still
 * renders its form, and only the final public branch reads the
 * error, for the notFound-vs-unavailable discrimination.
 */
const PublicLayer = ({
  enabled,
  recipeId,
  slug,
  shareToken,
  viewerKey,
  loadingFallback,
  children,
}: {
  enabled: boolean;
  recipeId: string;
  slug?: string;
  shareToken?: string;
  viewerKey: string;
  loadingFallback: ReactNode;
  children: ReactNode;
}) => {
  const parent = useContext(RecipeLayerContext);
  const wakeKey = useSuspenseWake(
    enabled
      ? [...queryKeys.publicRecipe(recipeId, slug, shareToken), viewerKey]
      : undefined,
    true,
  );
  if (!enabled) {
    return <>{children}</>;
  }
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={(_retry, error) => (
            <RecipeLayerContext.Provider
              value={{...parent, publicData: undefined, publicError: error}}
            >
              {children}
            </RecipeLayerContext.Provider>
          )}
        >
          <Suspense key={wakeKey} fallback={loadingFallback}>
            <PublicRecipeContent
              recipeId={recipeId}
              slug={slug}
              shareToken={shareToken}
              viewerKey={viewerKey}
            >
              {children}
            </PublicRecipeContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/**
 * The authenticated layer: rendered only with a session (the old
 * query's gate, kept inside the layer). Its boundary's fallback
 * runs the decision with the thrown error in hand — the #885
 * discrimination decides what it means — and the boundary's retry
 * refetches the failed read on remount.
 */
const AuthedLayer = ({
  enabled,
  recipeId,
  shareToken,
  loadingFallback,
  children,
}: {
  enabled: boolean;
  recipeId: string;
  shareToken?: string;
  loadingFallback: ReactNode;
  children: ReactNode;
}) => {
  const parent = useContext(RecipeLayerContext);
  // A disabled observer on the authed key, held by this committed
  // layer: while the content below suspends before ever committing
  // it has no live observer of its own, so without this observer
  // the settled cache entry can be garbage-collected before the
  // retry render reads it (the test client's gcTime-0 made that a
  // suspend-refetch loop) and the error settle is lost with it.
  // It fetches nothing itself; it only keeps the entry alive.
  useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId, {shareToken}),
    enabled: false,
  });
  // wakeOnError: the authed content no longer throws its settled
  // error to this boundary (see AuthedRecipeContent), so an error
  // settle must wake the suspended layer exactly like the public
  // layer's does, or the lost-ping case leaves it on the fallback.
  const wakeKey = useSuspenseWake(
    enabled ? queryKeys.recipe(recipeId) : undefined,
    true,
  );
  if (!enabled) {
    return <>{children}</>;
  }
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={(retry, error) => (
            <RecipeLayerContext.Provider
              value={{...parent, authedData: undefined, authedError: error}}
            >
              <AuthedRetryContext.Provider value={retry}>
                {children}
              </AuthedRetryContext.Provider>
            </RecipeLayerContext.Provider>
          )}
        >
          <Suspense key={wakeKey} fallback={loadingFallback}>
            <AuthedRecipeContent recipeId={recipeId} shareToken={shareToken}>
              {children}
            </AuthedRecipeContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/** The boundary retry for a failed authenticated read, when the
 * decision below is rendered from the authed layer's error
 * fallback: the decision's retry must clear the caught error and
 * remount the read (its `onRetryAuthDecision` prop), which a plain
 * refetch cannot do while the boundary is holding the error. */
const AuthedRetryContext = createContext<(() => void) | null>(null);

/**
 * The versions layer (owner branch): while the version list is in
 * flight — and if it fails — the owner form renders with the
 * pre-conversion pending/failed states (an empty version list),
 * exactly as the old gated query's defaults presented. Both
 * fallbacks provide that empty list and render the same children
 * (the version-detail layer and the owner section below it).
 */
const VersionsLayer = ({
  recipeId,
  children,
}: {
  recipeId: string;
  children: ReactNode;
}) => {
  const parent = useContext(OwnerLayerContext);
  const wakeKey = useSuspenseWake(queryKeys.versions(recipeId));
  const fallback = (
    <OwnerLayerContext.Provider value={{...parent, versions: []}}>
      {children}
    </OwnerLayerContext.Provider>
  );
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary onReset={reset} fallback={() => fallback}>
          <Suspense key={wakeKey} fallback={fallback}>
            <VersionsContent recipeId={recipeId}>{children}</VersionsContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/**
 * The alternate-version layer (owner branch): rendered only when
 * viewing an alternate version (the old query's gate, kept inside
 * the layer). While it is in flight — and if it fails — the owner
 * form renders the unmerged recipe, as the old gated query's
 * defaults presented.
 */
const VersionDetailLayer = ({
  enabled,
  recipeId,
  versionId,
  children,
}: {
  enabled: boolean;
  recipeId: string;
  versionId: string;
  children: ReactNode;
}) => {
  const parent = useContext(OwnerLayerContext);
  const wakeKey = useSuspenseWake(
    enabled ? queryKeys.version(recipeId, versionId) : undefined,
  );
  if (!enabled) {
    return <>{children}</>;
  }
  const fallback = (
    <OwnerLayerContext.Provider value={{...parent, versionDetail: undefined}}>
      {children}
    </OwnerLayerContext.Provider>
  );
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary onReset={reset} fallback={() => fallback}>
          <Suspense key={wakeKey} fallback={fallback}>
            <VersionDetailContent recipeId={recipeId} versionId={versionId}>
              {children}
            </VersionDetailContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/**
 * The owner section, fed by the owner layers' settled values: the
 * (possibly version-merged) displayed recipe over the version list
 * the layers settled on.
 */
const OwnerSectionFromLayers = ({
  recipe,
  publicRecipe,
  servings,
  onServingsChange,
  onSelectVersion,
}: {
  recipe: RecipeDetail;
  publicRecipe: PublicRecipeDetail | null;
  servings: number | null;
  onServingsChange: (servings: number | null) => void;
  onSelectVersion: (versionId: string) => void;
}) => {
  const {versions, versionDetail} = useContext(OwnerLayerContext);
  return (
    <OwnerRecipeSection
      recipe={recipe}
      displayRecipe={
        versionDetail
          ? mergeVersionIntoRecipe(recipe, versionDetail)
          : recipe
      }
      versions={versions}
      publicRecipe={publicRecipe}
      servings={servings}
      onServingsChange={onServingsChange}
      onSelectVersion={onSelectVersion}
    />
  );
};

type RecipeDecisionProps = {
  publicRoute: boolean;
  recipeId: string;
  slug?: string;
  shareToken?: string;
  session: Session | null | undefined;
  /** The public read's settled data, or undefined while it has none
   * (signed-out app route, or its boundary caught a failure). */
  publicData: PublicRecipeData | undefined;
  /** The public read's thrown failure, when its boundary caught one. */
  publicError: Error | null;
  /** The authenticated read's settled data, or undefined while it
   * has none (signed out, or its boundary caught a failure). */
  authedData: AuthedRecipeData | undefined;
  /** The authenticated read's thrown failure, when its boundary
   * caught one — the #885 discrimination reads it. */
  authedError: Error | null;
  /** The /auth/me app user id, once that read has settled. */
  currentUserId: string | undefined;
  /** Refetch the decision fetches (the boundary retry, or a plain
   * refetch of both recipe queries where no boundary is in play). */
  onRetryAuthDecision: () => void;
  servings: number | null;
  onServingsChange: (servings: number | null) => void;
  selectedVersionId: string | null;
  onSelectVersion: (versionId: string | null) => void;
};

/**
 * The viewer decision, run over the converted reads' settled
 * values (see the file header): owner vs signed-in non-owner vs
 * signed-out guest vs no-access, with the slug-canonical redirects
 * and the document head. Every branch is the pre-conversion
 * page's, fed by props instead of query results.
 */
const RecipeDecision = ({
  publicRoute,
  recipeId,
  slug,
  shareToken,
  session,
  publicData,
  publicError,
  authedData,
  authedError,
  currentUserId,
  onRetryAuthDecision,
  servings,
  onServingsChange,
  selectedVersionId,
  onSelectVersion,
}: RecipeDecisionProps) => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const origin = useDocumentOrigin();
  const logger = useAnalyticsLogger();
  const queryClient = useQueryClient();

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
      if (!session || !currentUserId || !publicData?.viewerIsOwner) {
        return null;
      }
      const {recipe, communityRating, viewerRating, viewerRatingIsStale} =
        publicData;
      return {
        ...recipe,
        userId: currentUserId,
        communityRating,
        viewerRating,
        viewerRatingIsStale,
      };
    },
    [session, currentUserId, publicData],
  );

  const authedRecipe = authedData ?? publicOwnerRecipe ?? undefined;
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
  const authedErrorIsNotFound =
    authedError instanceof Error &&
    (authedError.message === 'Recipe not found' ||
      authedError.message.startsWith('API error 404'));
  const authDecisionFailed =
    session !== null &&
    session !== undefined &&
    authedError !== null &&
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
    if (sessionUserId && authedError !== null) {
      void queryClient.refetchQueries({
        queryKey: queryKeys.recipe(recipeId),
      });
    }
  }, [sessionUserId, authedError, queryClient, recipeId]);

  const activeVersionId = selectedVersionId ?? authedRecipe?.versionId ?? '';

  const viewingAlternateVersion =
    authedRecipe !== undefined && activeVersionId !== authedRecipe.versionId;

  const displayRecipe = authedRecipe ?? null;

  // #879: the image-pending state the guest branches pass to the DS
  // page (its skeleton hero); the owner branch computes its own
  // against the version-merged recipe in OwnerRecipeSection. The
  // displayed recipe governs when there is one; on the public route
  // before sign-in resolves, the public recipe does.
  const isImagePending = useRecipeImagePending(
    displayRecipe ?? publicData?.recipe ?? null,
  );

  useEffect(() => {
    onServingsChange(null);
  }, [activeVersionId, onServingsChange]);

  useEffect(() => {
    const versionId = searchParams.get('versionId');
    if (!versionId || !recipeId) {
      return;
    }
    onSelectVersion(versionId);
    const next = new URLSearchParams(searchParams);
    next.delete('versionId');
    setSearchParams(next, {replace: true});
  }, [recipeId, searchParams, setSearchParams, onSelectVersion]);

  // The public route renders every state inside the one AppShell
  // (#620); the app route's shell comes from the router layout.
  const wrapPublic = (content: ReactNode) =>
    publicRoute ? <AppShell>{content}</AppShell> : content;

  const dsState = (state: 'loading' | 'notFound' | 'unavailable') =>
    wrapPublic(<DsRecipeDetailPage state={state} />);

  if (publicRoute) {
    // Slug-canonical redirect (from the retired public host): the
    // public response names the canonical slug; any URL whose slug
    // differs replaces to it — a stale slug AND the bare-ID form
    // (no slug at all: the response's slugMismatch flag only covers
    // a supplied-but-wrong slug, so comparing the canonical slug
    // against the route slug directly is what canonicalizes bare
    // IDs, #984) — preserving the share token and any other query
    // params.
    if (publicData && publicData.canonicalSlug !== slug) {
      const nextParams = new URLSearchParams(searchParams);
      const query = nextParams.toString();
      return (
        <Navigate
          to={`/recipe/${recipeId}/${publicData.canonicalSlug}${query ? `?${query}` : ''}`}
          replace
        />
      );
    }
    // With an authenticated recipe in hand its stored slug is the
    // canonical one (the public query may still be in flight).
    if (authedRecipe && !publicData && slug !== recipeSlugFor(authedRecipe)) {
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

  const headRecipe: PublicRecipeDetail | null = publicData
    ? publicData.recipe
    : authedRecipe
      ? (() => {
          const {userId: _userId, ...rest} = authedRecipe;
          return {...rest, authorDisplayName: null};
        })()
      : null;
  const headSlug = headRecipe
    ? (publicData?.canonicalSlug ?? recipeSlugFor(headRecipe))
    : null;
  const head = publicRoute && headRecipe && headSlug ? (
    <RecipePageHead
      recipe={headRecipe}
      canonicalUrl={buildRecipePermalink(origin, {
        id: headRecipe.id,
        slug: headSlug,
      })}
      communityRating={
        publicData?.communityRating ?? authedRecipe?.communityRating ?? null
      }
    />
  ) : null;

  const withHead = (content: ReactNode) => (
    <>
      {head}
      {wrapPublic(content)}
    </>
  );

  // App route only: a settled 404 from the authenticated fetch wins
  // over a cached recipe (a recipe deleted elsewhere must not keep
  // rendering from cache) — checked before any branch that would
  // render the cached data. On the public route the public fetch
  // governs instead.
  if (!publicRoute && authedErrorIsNotFound) {
    return <RouteErrorView isNotFound />;
  }

  // Owner: the full owner form, with versions and every action. The
  // versions and alternate-version reads convert as their own
  // conditionally rendered content components (see their doc
  // comments): while either is in flight — and if either fails —
  // the owner form renders with the pre-conversion pending/failed
  // states (an empty version list, the unmerged recipe), exactly as
  // the old gated queries' defaults presented.
  if (isOwner && authedRecipe) {
    return withHead(
      <VersionsLayer recipeId={recipeId}>
        <VersionDetailLayer
          enabled={viewingAlternateVersion}
          recipeId={recipeId}
          versionId={activeVersionId}
        >
          <OwnerSectionFromLayers
            recipe={authedRecipe}
            publicRecipe={publicData?.recipe ?? null}
            servings={servings}
            onServingsChange={onServingsChange}
            onSelectVersion={onSelectVersion}
          />
        </VersionDetailLayer>
      </VersionsLayer>,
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
    // recipe. Show a recoverable error with a retry instead. (A
    // signed-out viewer never reaches this branch, and a 404 from
    // the authenticated fetch still lets the public data govern.)
    if (authDecisionFailed) {
      return withHead(
        <RouteErrorView
          isNotFound={false}
          action={{label: 'Try again', onPress: onRetryAuthDecision}}
        />,
      );
    }
    // Signed-out (or a signed-in viewer the authenticated fetch could
    // not serve but the public fetch can): the guest form fed by the
    // public data, in the variant the viewer's auth state selects.
    if (publicData?.recipe) {
      const data = publicData;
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
    // No-access / missing, keyed off the fetch result only: an access
    // denial renders the unavailable treatment; anything else (404, a
    // settled query with no data) renders not found.
    if (publicError) {
      const message =
        publicError instanceof Error ? publicError.message : 'Unknown error';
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
  if (!authedRecipe) {
    return (
      <RouteErrorView
        isNotFound={!authedError}
        action={
          authedError && !authedErrorIsNotFound
            ? {label: 'Try again', onPress: onRetryAuthDecision}
            : undefined
        }
      />
    );
  }
  return <DsRecipeDetailPage state="loading" />;
};


/**
 * The decision, fed by the layers' context: the settled values the
 * layers provided (or, from a boundary fallback, the thrown error),
 * with the boundary retry substituted for the plain refetch when
 * the decision is being rendered from the authed layer's error
 * fallback.
 */
const RecipeDecisionFromLayers = (
  props: Omit<
    RecipeDecisionProps,
    | 'publicData'
    | 'publicError'
    | 'authedData'
    | 'authedError'
    | 'currentUserId'
  >,
) => {
  const layers = useContext(RecipeLayerContext);
  const boundaryRetry = useContext(AuthedRetryContext);
  return (
    <RecipeDecision
      {...props}
      publicData={layers.publicData}
      publicError={layers.publicError ?? null}
      authedData={layers.authedData}
      authedError={layers.authedError ?? null}
      currentUserId={layers.currentUserId}
      onRetryAuthDecision={boundaryRetry ?? props.onRetryAuthDecision}
    />
  );
};

const UnifiedRecipePage = ({publicRoute}: {publicRoute: boolean}) => {
  const params = useParams();
  // The route entry below sets publicRoute only when the `id` param
  // is present, so the public arm needs no fallback for it.
  const recipeId = publicRoute ? params['id']! : (params['recipeId'] ?? '');
  const slug = params['slug'];
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get('t') ?? undefined;
  const {session} = useAuth();
  const [servings, setServings] = useState<number | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    () => searchParams.get('versionId'),
  );
  const queryClient = useQueryClient();

  const handleServingsChange = useCallback(
    (next: number | null) => {
      setServings(next);
    },
    [],
  );
  const handleSelectVersion = useCallback(
    (versionId: string | null) => {
      setSelectedVersionId(versionId);
    },
    [],
  );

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

  // The decision fetches start in parallel (#1229): as sibling
  // hooks they all fired on mount; as layered suspense reads they
  // would otherwise start one layer at a time, so the host
  // prefetches the same keys up front and each layer's suspense
  // read consumes the in-flight (or settled) cache entry. The SSR
  // loader prefetches these keys too, so a server render arrives
  // already settled.
  useEffect(() => {
    if (!recipeId) {
      return;
    }
    if (publicRoute) {
      void queryClient.prefetchQuery({
        queryKey: [
          ...queryKeys.publicRecipe(recipeId, slug, shareToken),
          viewerKey,
        ],
        queryFn: () =>
          eciperay.recipes.getPublic(recipeId, {slug, shareToken}),
        retry: false,
      });
    }
    if (session) {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.recipe(recipeId),
        queryFn: () => eciperay.recipes.get(recipeId, {shareToken}),
      });
      void queryClient.prefetchQuery({
        queryKey: queryKeys.currentUser(session.user.id),
        queryFn: () => eciperay.auth.me(),
      });
    }
  }, [publicRoute, queryClient, recipeId, session, shareToken, slug, viewerKey]);

  const retryAuthDecision = useCallback(() => {
    void queryClient.refetchQueries({
      queryKey: queryKeys.recipe(recipeId),
    });
    if (publicRoute && recipeId) {
      void queryClient.refetchQueries({
        queryKey: [
          ...queryKeys.publicRecipe(recipeId, slug, shareToken),
          viewerKey,
        ],
      });
    }
  }, [publicRoute, queryClient, recipeId, shareToken, slug, viewerKey]);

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

  // The public route renders every state inside the one AppShell
  // (#620); the app route's shell comes from the router layout.
  const wrapPublic = (content: ReactNode) =>
    publicRoute ? <AppShell>{content}</AppShell> : content;

  const dsState = (state: 'loading' | 'notFound' | 'unavailable') =>
    wrapPublic(<DsRecipeDetailPage state={state} />);

  // The decision layers, composed as one static tree of real
  // components (see RecipeLayerData): the structure is identical
  // whether or not a session exists and on both routes, so a
  // session arriving mid-load switches the current-user layer from
  // pass-through to fetching in place instead of reparenting the
  // suspended public layer beneath it.
  return (
    <CurrentUserLayer
      userId={session?.user.id}
      loadingFallback={dsState('loading')}
    >
      <PublicLayer
        enabled={publicRoute}
        recipeId={recipeId}
        slug={slug}
        shareToken={shareToken}
        viewerKey={viewerKey}
        loadingFallback={dsState('loading')}
      >
        <AuthedLayer
          enabled={Boolean(session)}
          recipeId={recipeId}
          shareToken={shareToken}
          loadingFallback={dsState('loading')}
        >
          <RecipeDecisionFromLayers
            publicRoute={publicRoute}
            recipeId={recipeId}
            slug={slug}
            shareToken={shareToken}
            session={session}
            servings={servings}
            onServingsChange={handleServingsChange}
            selectedVersionId={selectedVersionId}
            onSelectVersion={handleSelectVersion}
            onRetryAuthDecision={retryAuthDecision}
          />
        </AuthedLayer>
      </PublicLayer>
    </CurrentUserLayer>
  );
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
