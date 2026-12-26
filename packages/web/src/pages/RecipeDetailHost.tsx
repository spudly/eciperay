/* eslint-disable max-lines -- detail host: every section's queries, mutations, and view-model mapping */
import {
  canEditActiveRecipeMetadata,
  canEditDraftVersion,
  computeRecipeWarnings,
  formatTotalTimeLabel,
  formatServingsOverviewLabel,
  GENERATED_RECIPE_IMAGE_ASPECT_RATIO,
  invalidateRecipeQueries,
  isActiveScaleMultiplier,
  nutritionFacts,
  queryKeys,
  RecipeDetailPage,
  RECIPE_SCALE_MULTIPLIERS,
  recipeAttribution,
  recipeCategoryLabel,
  removeRecipeView,
  resizedImageUrl,
  servingsForMultiplier,
  toRecipeDetailIngredients,
  toRecipeDetailInstructions,
  toRecipeDetailPageCommentsProps,
  truncateChangeSummary,
  useAuth,
  useDeleteRecipe,
  useRecipeCommentsProps,
  useRecipeSharingProps,
  type RecipeDetailPageNutritionProps,
  type RecipeScaleMultiplier,
} from '@eciperay/client';
import type {
  CookLogInput,
  RecipeDetail,
  RecipeRatingSummary,
  RecipeVersionSummary,
} from '@eciperay/types';
import {tagColorNameForHex} from '@spudly/ui/themes/tagColors';
import {useLingui} from '@lingui/react';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {useNavigate} from 'react-router-dom';

import {PrintRecipeSheet} from '../components/PrintRecipeSheet.js';
import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {eciperay} from '../lib/api.js';
import {useDocumentOrigin} from '../lib/documentOrigin.js';
import {printRecipe} from '../lib/printRecipe.js';
import {useSuspenseWake} from '../lib/useSuspenseWake.js';
import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage.js';
import {shareRecipe} from '../lib/shareRecipe.js';

type RecipeDetailHostProps = {
  recipe: RecipeDetail;
  displayRecipe: RecipeDetail;
  /** #879: the auto-generated image may still be in flight — the page
   * renders its skeleton hero at the generated image's aspect ratio. */
  isImagePending?: boolean;
  versions: RecipeVersionSummary[];
  onSelectVersion: (versionId: string) => void;
  currentServings: number;
  scaleFactor: number;
  onServingsChange: (servings: number) => void;
};

/**
 * The web recipe detail page's host (B7 cluster C7, design-system#130): the
 * design system's RecipeDetailPage renders the surface — pinned chrome above a
 * single scroll view holding every section — and this component is its web-side
 * host, following the native app's RecipeDetailView host prop-for-prop where
 * the platforms agree. Everything the page must not own stays here: the
 * recipe/version queries' results are mapped to the page's per-section
 * view-models at this boundary (version-history rows mapped from the
 * versions query, ingredient lines scaled by the client's formatter,
 * nutrition rows composed by the client's row builder), and every mutation
 * (version restore, tweak-manually, create-a-draft, rating, cook log,
 * recipe delete) plus the
 * sharing and comments sections keep their state and API calls web-side —
 * sharing and comments cross as the page's data props (B7 T1, #552; their host
 * logic lives in useRecipeSharingProps / useRecipeCommentsProps, following the
 * native app's prop-builder hooks).
 *
 * State lifetimes are mapped defensively, as in the app host: the tab
 * components this page replaced unmounted on every tab switch, which reset the
 * ingredients tab's missing set and closed the history tab's cook-log form. The
 * single-scroll page never unmounts its sections, so both resets hang off the
 * displayed recipe/version changing instead (see the effect below) — ingredient
 * ids are per-version and the cook-log form saves against the displayed
 * version, so neither piece of state may leak across versions.
 *
 * Deletion confirmations (#263 recipe, #266 cook log) and the nutrition notice
 * cross to the page as confirmation data props (ConfirmActionView view-models):
 * the page's Delete presses only report intent, and this host owns the dialogs'
 * open/pending/error state and the mutations behind them — a real dialog, not
 * window.confirm, which is suppressed in some browsers/webviews and made Delete
 * a silent no-op. Failures surface inside the dialog instead of failing
 * silently.
 */

/**
 * The scale string the page shows as selected for a base/current servings pair
 * when the servings were not set through a scale selection: the preset's string
 * when the applied servings are exactly that preset's, otherwise the exact
 * servings ratio as a plain number string — the same form the page's custom
 * chip formats ("2.5", never "2.50").
 */
const deriveScaleValue = (
  baseServings: number,
  currentServings: number,
): string => {
  const preset = RECIPE_SCALE_MULTIPLIERS.find(multiplier =>
    isActiveScaleMultiplier(baseServings, currentServings, multiplier),
  );
  return preset === undefined
    ? String(currentServings / baseServings)
    : String(preset);
};

const formatCookLogDate = (cookedAt: string): string =>
  new Date(cookedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

type CurrentUser = Awaited<ReturnType<typeof eciperay.auth.me>>;
type Substitutions = Awaited<
  ReturnType<typeof eciperay.ai.substitutions>
>;
type CookLogs = Awaited<ReturnType<typeof eciperay.cookLogs.list>>;
type Nutrition = Awaited<ReturnType<typeof eciperay.ai.nutrition>>;

/**
 * The current-user read (#1229 final tranche): the /auth/me lookup
 * that decides ownership for the recipe warnings, converted to
 * `useSuspenseQuery`. The old query was gated on a session
 * (`enabled: Boolean(session)`) and a gated query cannot be a
 * suspense query, so the gate is restructured, not swapped: the
 * host renders this content component only when a session exists
 * (a conditionally rendered child), so the hook itself is ungated.
 * It renders through a render prop so the host above the boundary
 * keeps every section — and all of the page's interactive state —
 * mounted while this read is in flight: the host's Suspense and
 * error fallbacks render the same page with no current user, which
 * is exactly what the old pending/failed query presented (ownership
 * unresolved, so no owner warnings yet).
 */
const CurrentUserContent = ({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const {data: currentUser} = useSuspenseQuery({
    queryKey: queryKeys.currentUser(userId),
    queryFn: () => eciperay.auth.me(),
  });

  return (
    <SectionDataContext.Provider value={{...parent, currentUser}}>
      {children}
    </SectionDataContext.Provider>
  );
};

/**
 * The substitutions read (#1229 final tranche): the
 * missing-ingredient lookup, converted to `useSuspenseQuery`,
 * following the guest host's tranche-13 conversion of the same
 * read. The old query was gated on a non-empty missing set
 * (`enabled: missingNames.length > 0`), so the host renders this
 * content component only when at least one ingredient is marked
 * missing (a conditionally rendered child) and the hook itself is
 * ungated. It renders through a render prop so the host above the
 * boundary keeps every other section — and all of the page's
 * interactive state — mounted while this read is in flight: the
 * host's Suspense fallback is the same page with the section's
 * loading flag set, exactly as the old `isFetching` flag behaved.
 */
const SubstitutionsContent = ({
  recipeId,
  missingNames,
  children,
}: {
  recipeId: string;
  missingNames: string[];
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const {data: substitutions, isFetching} = useSuspenseQuery({
    queryKey: [...queryKeys.recipe(recipeId), 'substitutions', missingNames],
    queryFn: () => eciperay.ai.substitutions(recipeId, missingNames),
  });

  return (
    <SectionDataContext.Provider
      value={{...parent, substitutions, isLoadingSubstitutions: isFetching}}
    >
      {children}
    </SectionDataContext.Provider>
  );
};

/**
 * The cook-history read (#1229 final tranche): the displayed
 * version's cook logs, converted to `useSuspenseQuery`. The old
 * query was ungated, so the hook swaps directly; it renders
 * through a render prop so the host above the boundary keeps every
 * other section mounted while this read is in flight — the host's
 * Suspense fallback is the same page with the history section's
 * loading flag set and an empty log list, exactly as the old
 * `isLoading` + default-empty state presented, and its error
 * fallback is the same page with an empty, settled history (the
 * old failed query rendered no error UI for this section).
 */
const CookLogsContent = ({
  recipeId,
  versionId,
  children,
}: {
  recipeId: string;
  versionId: string;
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const {data: cookLogs} = useSuspenseQuery({
    queryKey: queryKeys.cookLogs(recipeId, versionId),
    queryFn: () => eciperay.cookLogs.list(recipeId, versionId),
  });

  return (
    <SectionDataContext.Provider
      value={{...parent, cookLogs, isLoadingCookLogs: false}}
    >
      {children}
    </SectionDataContext.Provider>
  );
};

/**
 * The nutrition read (#1229 final tranche): the recipe's nutrition
 * estimate, converted to `useSuspenseQuery`. The old query was
 * ungated, so the hook swaps directly; it renders through a render
 * prop so the host above the boundary keeps every other section
 * mounted while this read is in flight — the host's Suspense
 * fallback is the same page with the nutrition section in its
 * loading state, exactly as the old `isLoading` state presented,
 * and its error fallback is the same page with the section in its
 * unavailable state (the old failed query left the estimate
 * undefined, which the section renders as unavailable).
 */
const NutritionContent = ({
  recipeId,
  children,
}: {
  recipeId: string;
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const {data: nutrition, isFetching} = useSuspenseQuery({
    queryKey: queryKeys.nutrition(recipeId),
    queryFn: () => eciperay.ai.nutrition(recipeId),
  });

  return (
    <SectionDataContext.Provider
      value={{
        ...parent,
        nutrition,
        isLoadingNutrition: false,
        isFetchingNutrition: isFetching,
      }}
    >
      {children}
    </SectionDataContext.Provider>
  );
};

/** The four converted reads' settled values, as the page render consumes them. */
type SectionData = {
  currentUser: CurrentUser | undefined;
  substitutions: Substitutions;
  isLoadingSubstitutions: boolean;
  cookLogs: CookLogs;
  isLoadingCookLogs: boolean;
  nutrition: Nutrition | undefined;
  isLoadingNutrition: boolean;
  isFetchingNutrition: boolean;
};


/**
 * The section reads' settled values, carried down the layer stack
 * by context (#1229 restructure): each layer is a stable real
 * component that provides its read's settled value — or, from its
 * boundary fallback, its section's old pending/failed values —
 * into this context, and the page component at the bottom renders
 * from the accumulated values. The layer tree's structure never
 * changes with the session or the displayed version: gates live
 * inside the layers, so a version change or a session arriving
 * never reparents a suspended layer (the render-prop chain this
 * replaces lost a suspended layer's wake-up exactly there — its
 * query settled with no live observer and the page stayed on its
 * loading fallback until a rerender).
 */
const SectionDataContext = createContext<SectionData>({
  currentUser: undefined,
  substitutions: [],
  isLoadingSubstitutions: false,
  cookLogs: [],
  isLoadingCookLogs: false,
  nutrition: undefined,
  isLoadingNutrition: false,
  isFetchingNutrition: false,
});

/** The page at the bottom of the layer stack, rendered from the
 * layers' accumulated section values through the host's renderPage. */
const HostSectionsPage = ({
  renderPage,
}: {
  renderPage: (sections: SectionData) => ReactNode;
}) => {
  const sections = useContext(SectionDataContext);
  return <>{renderPage(sections)}</>;
};


/** The current-user layer (outermost): a signed-out viewer has no
 * lookup to run — the layer is a pass-through with no current user,
 * as the old gated query's disabled state did. With a session, the
 * Suspense and error fallbacks both render the layers below with
 * no current user: the old pending/failed query left ownership
 * unresolved and the page rendered without owner warnings. */
const CurrentUserLayer = ({
  userId,
  children,
}: {
  userId?: string;
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const wakeKey = useSuspenseWake(userId ? queryKeys.currentUser(userId) : undefined);
  if (!userId) {
    return <>{children}</>;
  }
  const fallback = (
    <SectionDataContext.Provider value={{...parent, currentUser: undefined}}>
      {children}
    </SectionDataContext.Provider>
  );
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary onReset={reset} fallback={() => fallback}>
          <Suspense key={wakeKey} fallback={fallback}>
            <CurrentUserContent userId={userId}>{children}</CurrentUserContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/** The cook-history layer: the Suspense fallback is the page with
 * the section loading and an empty log list; the error fallback is
 * the page with an empty, settled history. */
const CookLogsLayer = ({
  recipeId,
  versionId,
  children,
}: {
  recipeId: string;
  versionId: string;
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const wakeKey = useSuspenseWake(queryKeys.cookLogs(recipeId, versionId));
  const withLogs = (cookLogs: CookLogs, isLoadingCookLogs: boolean) => (
    <SectionDataContext.Provider value={{...parent, cookLogs, isLoadingCookLogs}}>
      {children}
    </SectionDataContext.Provider>
  );
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={() => withLogs([], false)}
        >
          <Suspense key={wakeKey} fallback={withLogs([], true)}>
            <CookLogsContent recipeId={recipeId} versionId={versionId}>
              {children}
            </CookLogsContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/** The nutrition layer: the Suspense fallback is the page with the
 * section loading; the error fallback is the page with the section
 * unavailable. */
const NutritionLayer = ({
  recipeId,
  children,
}: {
  recipeId: string;
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const wakeKey = useSuspenseWake(queryKeys.nutrition(recipeId));
  const withNutrition = (isLoadingNutrition: boolean) => (
    <SectionDataContext.Provider
      value={{
        ...parent,
        nutrition: undefined,
        isLoadingNutrition,
        isFetchingNutrition: false,
      }}
    >
      {children}
    </SectionDataContext.Provider>
  );
  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={() => withNutrition(false)}
        >
          <Suspense key={wakeKey} fallback={withNutrition(true)}>
            <NutritionContent recipeId={recipeId}>{children}</NutritionContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/** The substitutions layer (innermost): no lookup to run while
 * nothing is marked missing — the layer is a pass-through with an
 * empty, settled substitutions section, as the old gated query's
 * disabled state did. The boundary is keyed by the missing set, so
 * a later change to the set remounts it and retries with the new
 * lookup; a failed lookup renders the page with an empty section,
 * as the old failed query did. */
const SubstitutionsLayer = ({
  recipeId,
  missingNames,
  children,
}: {
  recipeId: string;
  missingNames: string[];
  children: ReactNode;
}) => {
  const parent = useContext(SectionDataContext);
  const wakeKey = useSuspenseWake(
    missingNames.length > 0
      ? [...queryKeys.recipe(recipeId), 'substitutions', missingNames]
      : undefined,
  );
  if (missingNames.length === 0) {
    return <>{children}</>;
  }
  const withSubs = (isLoadingSubstitutions: boolean) => (
    <SectionDataContext.Provider
      value={{...parent, substitutions: [], isLoadingSubstitutions}}
    >
      {children}
    </SectionDataContext.Provider>
  );
  return (
    <QueryErrorResetBoundary key={missingNames.join('\u0000')}>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={() => withSubs(false)}
        >
          <Suspense key={wakeKey} fallback={withSubs(true)}>
            <SubstitutionsContent recipeId={recipeId} missingNames={missingNames}>
              {children}
            </SubstitutionsContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

export const RecipeDetailHost = ({
  recipe,
  displayRecipe,
  isImagePending = false,
  versions,
  onSelectVersion,
  currentServings,
  scaleFactor,
  onServingsChange,
}: RecipeDetailHostProps) => {
  const {i18n} = useLingui();
  const tryAgain = () =>
    i18n._({id: 'recipeDetail.pleaseTryAgain', message: 'Please try again.'});
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const origin = useDocumentOrigin();
  const {session} = useAuth();

  // Transient action feedback ("Version activated", "Sharing settings
  // updated", share outcomes), held by the retired OverviewTab and
  // passed to its panels; the page renders it from the overview
  // view-model.
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const actionMessageTimer = useRef<number | null>(null);
  const showActionMessage = (message: string) => {
    setActionMessage(message);
    // Cancel the previous dismissal: without this, a message shown
    // within 2.5s of an earlier one is cleared early by the earlier
    // timer — exactly the rapid success-then-error (or error-then-error)
    // sequence the #418 error messages can produce.
    if (actionMessageTimer.current !== null) {
      window.clearTimeout(actionMessageTimer.current);
    }
    actionMessageTimer.current = window.setTimeout(() => {
      setActionMessage(null);
      actionMessageTimer.current = null;
    }, 2500);
  };
  useEffect(
    () => () => {
      if (actionMessageTimer.current !== null) {
        window.clearTimeout(actionMessageTimer.current);
      }
    },
    [],
  );

  const invalidate = () =>
    invalidateRecipeQueries(
      queryClient,
      displayRecipe.id,
      displayRecipe.versionId,
    );

  // Sharing and comments (B7 T1, #552): their queries, drafts, and
  // mutations live in the section hooks; the sections cross into the
  // page as data props at the render below.
  const sharingProps = useRecipeSharingProps(
    eciperay,
    displayRecipe,
    showActionMessage,
    {
      baseUrl: origin,
      // The web share actions write to the clipboard; the hook
      // confirms through the action message ("Share link copied" /
      // "Permalink copied") and surfaces rejected mutations the same
      // way (#418).
      shareUrl: (url: string) => {
        void navigator.clipboard.writeText(url);
      },
      copyShareLinkLabel: i18n._({
        id: 'recipeSharing.copyLinkLabel',
        message: 'Copy share link',
      }),
      copyPermalinkLabel: i18n._({
        id: 'recipeSharing.copyPermalinkLabel',
        message: 'Copy',
      }),
      notifyOnShare: true,
      surfaceMutationErrors: true,
    },
  );
  // Comments (#869, DS #1067): the page's comments contract carries
  // no composer — the standalone comment form is gone; writing a
  // comment happens in the log-a-cook flow below, where the form's
  // rating and comment (its notes field) submit together as one
  // cook log. The stripper drops the hook's composer members before
  // the props reach the page, whose comments section then renders
  // only when the recipe already has comments.
  const commentsProps = toRecipeDetailPageCommentsProps(
    useRecipeCommentsProps(eciperay, {
      recipeId: recipe.id,
      ownerUserId: recipe.userId,
      surfaceMutationErrors: true,
    }),
  );

  // Lifecycle mutations (the retired OverviewActions): version
  // restore (#936) and tweak-manually version creation.
  // Every lifecycle mutation surfaces a rejection (#418): without an
  // onError a failure was silent — the user believed the change had
  // landed. A restore failure surfaces inside the restore
  // confirmation dialog instead of the action message, mirroring the
  // delete confirmations below: the dialog stays open with its error
  // so the user can retry or cancel from the same place.
  const showMutationError = (action: string) => (error: Error) => {
    showActionMessage(`${action}: ${error.message}`);
  };
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(
    null,
  );
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const restoreMutation = useMutation({
    mutationFn: (versionId: string) =>
      eciperay.versions.activate(displayRecipe.id, versionId),
    onSuccess: () => {
      setRestoringVersionId(null);
      setRestoreError(null);
      void invalidate();
      showActionMessage(
        i18n._({
          id: 'recipeDetail.versionRestored',
          message: 'Version restored',
        }),
      );
    },
    onError: error => {
      setRestoreError(
        i18n._({
          id: 'recipeDetail.couldNotRestoreVersion',
          message: 'Could not restore version: {error}',
          values: {
            error:
              error instanceof Error
                ? error.message
                : i18n._({
                    id: 'recipeDetail.restoreVersionFailed',
                    message: 'Restore failed',
                  }),
          },
        }),
      );
    },
  });
  const restoringVersion = versions.find(
    version => version.id === restoringVersionId,
  );
  const tweakManualMutation = useMutation({
    mutationFn: () => eciperay.versions.create(displayRecipe.id),
    onSuccess: version => {
      void invalidate();
      onSelectVersion(version.id);
    },
    onError: showMutationError(
      i18n._({
        id: 'recipeDetail.couldNotCreateVersion',
        message: 'Could not create a new version',
      }),
    ),
  });

  const isEditable = true;
  /* c8 ignore next 6 -- isEditable is a literal true above, so the null arm of this ternary is unreachable */
  const lifecycle = isEditable
    ? {
        isEditable,
        isTweakPending: tweakManualMutation.isPending,
      }
    : null;

  // Recipe deletion (#263): the page's Delete press opens the host's
  // confirmation dialog; the mutation is the shared useDeleteRecipe
  // (#676) — history cleanup is best-effort (the server delete already
  // succeeded, so a storage failure must not route to onError), and
  // success drops the deleted recipe's detail cache so navigating
  // back to its URL cannot render the stale cached recipe (#273).
  const [confirmingRecipeDelete, setConfirmingRecipeDelete] = useState(false);
  const [recipeDeleteError, setRecipeDeleteError] = useState<string | null>(
    null,
  );
  const {deleteRecipe, isDeletePending} = useDeleteRecipe(eciperay, recipe.id, {
    removeFromHistory: () =>
      removeRecipeView(recipeViewHistoryStorage, recipe.id).catch(
        () => undefined,
      ),
    invalidateLists: false,
    onDeleted: () => {
      void invalidateRecipeQueries(queryClient, recipe.id, recipe.versionId);
      void navigate('/recipes');
      // Runs after navigate so this page does not flash its not-found
      // state on the way out.
      queryClient.removeQueries({queryKey: queryKeys.recipe(recipe.id)});
    },
    onError: error => {
      setRecipeDeleteError(
        i18n._({
          id: 'recipeDetail.couldNotDeleteRecipe',
          message: 'Could not delete recipe: {error}',
          values: {
            error:
              error instanceof Error
                ? error.message
                : i18n._({
                    id: 'recipeDetail.recipeDeletionFailed',
                    message: 'Recipe deletion failed',
                  }),
          },
        }),
      );
    },
  });

  // Ratings (@spudly/ui 17, DS #1067 — the v17 adoption needed by
  // #891): the hero ratings overlay is two numbers plus press
  // intents — the viewer's own rating when they have one, the
  // community average otherwise. A press opens the log-a-cook flow,
  // where the rating is actually entered; the old controlled star
  // input and its put/delete rating mutation left the contract.
  const ratingsSummary = recipe as RecipeDetail & RecipeRatingSummary;
  const communityRating = ratingsSummary.communityRating;
  const ratings = {
    communityRating: communityRating?.average ?? null,
    personalRating: session ? (ratingsSummary.viewerRating ?? null) : null,
    ...(session
      ? {
          onPersonalRatingPress: () => {
            setShowCookLogForm(true);
          },
        }
      : {}),
  };

  // Ingredients (the retired IngredientsTab): the missing set and the
  // substitutions lookup it drives stay host-side; rows are
  // view-modeled with their missing flags.
  const [missingIds, setMissingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const toggleMissing = (ingredientId: string) => {
    setMissingIds(current => {
      const next = new Set(current);
      if (next.has(ingredientId)) {
        next.delete(ingredientId);
      } else {
        next.add(ingredientId);
      }
      return next;
    });
  };
  const missingNames = displayRecipe.ingredients
    .filter(ingredient => missingIds.has(ingredient.id))
    .map(ingredient => ingredient.name);

  const baseServings = displayRecipe.servings;

  // The selected scale is host state, not a pure derivation from the
  // servings — the same echo contract the app host documents (#73):
  // the page's custom chip renders selected with its value only when
  // the host echoes a non-preset scaleValue back, and a derivation can
  // only name presets. The state is keyed to the base and servings the
  // selection was recorded at; a render-time mismatch means the
  // servings moved without a selection behind them (the page resets
  // them on a version switch), so the selection re-derives from the
  // servings that actually apply.
  const [scaleSelection, setScaleSelection] = useState(() => ({
    baseServings,
    servings: currentServings,
    value: deriveScaleValue(baseServings, currentServings),
  }));
  if (
    scaleSelection.baseServings !== baseServings ||
    scaleSelection.servings !== currentServings
  ) {
    setScaleSelection({
      baseServings,
      servings: currentServings,
      value: deriveScaleValue(baseServings, currentServings),
    });
  }
  const scaleValue = scaleSelection.value;

  // Cook history (the retired CookHistoryTab): the entries are
  // view-modeled in the page render below; the form's open state, its
  // mutation, and the form itself stay here and enter through the
  // page's form slot.
  const [showCookLogForm, setShowCookLogForm] = useState(false);
  const createCookLogMutation = useMutation({
    mutationFn: (input: CookLogInput) =>
      eciperay.cookLogs.create(recipe.id, displayRecipe.versionId, input),
    onSuccess: async () => {
      await invalidateRecipeQueries(
        queryClient,
        recipe.id,
        displayRecipe.versionId,
      );
      setShowCookLogForm(false);
    },
  });

  // Cook-log deletion (#266) confirms through the page's
  // cookLogDeleteConfirmation data prop, mirroring the recipe deletion
  // above: the page's per-entry Delete press reports the entry's id,
  // and the mutation plus its error surface live here. The entry
  // being confirmed is looked up from the settled cook logs in the
  // page render below.
  const [confirmingCookLogDeleteId, setConfirmingCookLogDeleteId] = useState<
    string | null
  >(null);
  const [cookLogDeleteError, setCookLogDeleteError] = useState<string | null>(
    null,
  );
  const deleteCookLogMutation = useMutation({
    mutationFn: (cookLogId: string) =>
      eciperay.cookLogs.remove(recipe.id, displayRecipe.versionId, cookLogId),
    onSuccess: async () => {
      await invalidateRecipeQueries(
        queryClient,
        recipe.id,
        displayRecipe.versionId,
      );
      setConfirmingCookLogDeleteId(null);
      setCookLogDeleteError(null);
    },
    onError: error => {
      setCookLogDeleteError(
        i18n._({
          id: 'recipeDetail.couldNotDeleteCookLogEntry',
          message: 'Could not delete entry: {error}',
          values: {
            error:
              error instanceof Error
                ? error.message
                : i18n._({
                    id: 'recipeDetail.deleteCookLogEntryFailed',
                    message: 'Failed to delete entry',
                  }),
          },
        }),
      );
    },
  });

  // Nutrition (the retired NutritionTab): the estimate query's
  // manual refresh stays here; the estimate itself is mapped to the
  // page's loading/unavailable/ready union in the page render below.
  const [isRefreshingNutrition, setIsRefreshingNutrition] = useState(false);
  const [nutritionErrorVisible, setNutritionErrorVisible] = useState(false);
  // Token for the in-flight nutrition refresh: bumped when a new
  // refresh starts and when the displayed recipe changes, so a stale
  // request settling later cannot open the error dialog or clear the
  // refreshing flag for the recipe now on display.
  const nutritionRequestRef = useRef(0);
  const handleNutritionRefresh = async () => {
    const requestId = ++nutritionRequestRef.current;
    const recipeId = recipe.id;
    setIsRefreshingNutrition(true);
    try {
      const next = await eciperay.ai.nutrition(recipeId, {refresh: true});
      queryClient.setQueryData(queryKeys.nutrition(recipeId), next);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.recipe(recipeId),
      });
      void queryClient.invalidateQueries({queryKey: queryKeys.recipeLists()});
    } catch {
      if (nutritionRequestRef.current !== requestId) {
        return;
      }
      // Not showActionMessage: that message renders in the overview at
      // the top of the page's single scroll view and clears after
      // 2.5 seconds, while the nutrition panel is the last section —
      // a user who pressed Estimate/Refresh there would likely never
      // see it (#354, mirroring the app fix in PR #349). The notice
      // dialog (the page's nutritionNotice data prop) is the web
      // counterpart of the app's native alert: viewport-visible
      // regardless of scroll position and up until dismissed.
      setNutritionErrorVisible(true);
    } finally {
      if (nutritionRequestRef.current === requestId) {
        setIsRefreshingNutrition(false);
      }
    }
  };

  // The tab components unmounted on every tab switch, resetting the
  // ingredients tab's missing set and closing the history tab's form.
  // The single-scroll page never unmounts sections, so both resets hang
  // off the displayed recipe/version changing: the missing set holds
  // per-version ingredient ids (a mark on one version must never flag
  // another version's rows or drive its substitutions lookup), an open
  // cook-log form saves against the displayed version, and a pending
  // cook-log deletion names an entry of the version on display — all
  // three close rather than leaking across versions. Within one
  // displayed version the form still closes only through its own paths
  // (Cancel/success), as before.
  // The reset runs as a render-phase state adjustment, not an
  // effect: when the displayed version changes, the converted
  // section reads for the new version suspend, so the commit (and
  // any effect hanging off it) waits on those fetches while the
  // layers' Suspense fallbacks already render the page from this
  // state — an effect-based reset left the previous version's
  // missing marks and open cook-log form visible in those fallback
  // renders until the new version's sections settled.
  const displayedVersionKey = `${displayRecipe.id}:${displayRecipe.versionId}`;
  const [resetVersionKey, setResetVersionKey] = useState(displayedVersionKey);
  if (resetVersionKey !== displayedVersionKey) {
    setResetVersionKey(displayedVersionKey);
    setMissingIds(new Set());
    setShowCookLogForm(false);
    setConfirmingCookLogDeleteId(null);
    setCookLogDeleteError(null);
  }

  // Nutrition is keyed by recipe (not by displayed version): only a
  // recipe change makes an in-flight refresh stale. Invalidate it and
  // reset its UI state for the new recipe; a version switch of the
  // same recipe leaves the refresh alone.
  useEffect(() => {
    nutritionRequestRef.current += 1;
    setIsRefreshingNutrition(false);
    setNutritionErrorVisible(false);
  }, [recipe.id]);

  const canEditDraft = canEditDraftVersion(displayRecipe.versionId, versions);
  const canEditMetadata = canEditActiveRecipeMetadata(
    displayRecipe.versionId,
    recipe.versionId,
    versions,
  );

  const handleShare = async () => {
    try {
      // #534: the Share action shares an Eciperay link, not recipe text.
      // Public recipes need no token; for private/unlisted recipes obtain
      // the share link first (the server mints a token on first use for a
      // private recipe, without changing its visibility).
      const shareToken =
        displayRecipe.visibility === 'public'
          ? undefined
          : (await eciperay.recipes.getShareLink(displayRecipe.id)).shareToken;
      const result = await shareRecipe(displayRecipe, {shareToken});
      showActionMessage(
        result === 'copied'
          ? i18n._({
              id: 'recipeDetail.shareLinkCopiedToClipboard',
              message: 'Share link copied to clipboard',
            })
          : i18n._({id: 'recipeDetail.recipeShared', message: 'Recipe shared'}),
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      showActionMessage(
        i18n._({
          id: 'recipeDetail.couldNotShareRecipe',
          message: 'Could not share recipe',
        }),
      );
    }
  };

  // The page, parameterized by the converted reads' settled values so
  // the section boundaries below can render this same page in each
  // section's loading and error states. Every hook and piece of
  // interactive state lives in this host, above those boundaries, so
  // a suspending or failed section read never unmounts them (the
  // guest host's renderPage pattern, #1229 tranche 13).
  const renderPage = (sections: SectionData) => {
    const {
      currentUser,
      substitutions,
      isLoadingSubstitutions,
      cookLogs,
      isLoadingCookLogs,
      nutrition,
      isLoadingNutrition,
      isFetchingNutrition,
    } = sections;

    const confirmingCookLog = cookLogs.find(
      log => log.id === confirmingCookLogDeleteId,
    );

    const nutritionProps: RecipeDetailPageNutritionProps = isLoadingNutrition
      ? {state: 'loading'}
      : !nutrition
        ? {
            state: 'unavailable',
            isRefreshing: isRefreshingNutrition,
            onEstimatePress: () => {
              void handleNutritionRefresh();
            },
          }
        : {
            state: 'ready',
            facts: nutritionFacts(nutrition),
            disclaimer: nutrition.disclaimer,
            isRefreshing: isRefreshingNutrition,
            isFetching: isFetchingNutrition,
            onRefreshPress: () => {
              void handleNutritionRefresh();
            },
          };

    // Recipe warnings (#643 warnings tranche): owners see warnings
    // about a recipe whenever they view it — ingredients no step
    // mentions, and ingredients steps mention that are not on the
    // list. Non-owners (shared/public viewers) never see them. The
    // app user id comes from /auth/me: a recipe's `userId` is a
    // `users.id`, not the session's Supabase auth uid (#877), so
    // ownership comparisons use this id.
    const isOwner =
      currentUser?.id !== undefined && currentUser.id === recipe.userId;
    const recipeWarnings = isOwner ? computeRecipeWarnings(displayRecipe) : [];
    const recipeWarningLines = recipeWarnings.map(warning =>
      warning.kind === 'unmentioned-ingredient'
        ? i18n._({
            id: 'recipeWarnings.unmentionedIngredient',
            message:
              '{name} is on the ingredient list, but no step mentions it.',
            values: {name: warning.ingredientName},
          })
        : warning.kind === 'missing-ingredient'
          ? i18n._({
              id: 'recipeWarnings.missingIngredient',
              message:
                'Step {stepNumber} mentions {name}, which is not on the ingredient list.',
              values: {
                stepNumber: warning.stepNumber,
                name: warning.ingredientName,
              },
            })
          : warning.kind === 'missing-step'
            ? i18n._({
                id: 'recipeWarnings.missingStep',
                message:
                  'No step makes the {term} — the step that prepares it may be missing.',
                values: {term: warning.preparationTerm},
              })
            : i18n._({
                id: 'recipeWarnings.collectiveMention',
                message:
                  'Step {stepNumber} refers to {term} collectively — name each ingredient in the step instead.',
                values: {
                  stepNumber: warning.stepNumber,
                  term: warning.term,
                },
              }),
    );

    return (
      <>
        {/* Browser print (#1065): the print-only sheet for the displayed
            recipe — the same recipe object the Print button prints —
            so Ctrl+P matches the button's clean format. */}
        <PrintRecipeSheet recipe={displayRecipe} />
        <RecipeDetailPage
          state="ready"
          // Recipe-owner warnings (#643, DS #948): the page renders
          // them as a warning Alert above the overview from this data
          // prop; absent/empty renders nothing. Replaces the former
          // host-rendered RecipeWarningsBanner (deleted).
          warnings={
            recipeWarningLines.length > 0
              ? {
                  heading: i18n._({
                    id: 'recipeWarnings.heading',
                    message: 'Recipe warnings',
                  }),
                  lines: recipeWarningLines,
                }
              : null
          }
        versionHistory={{
          // Version history (#936, @spudly/ui 15): every version as a
          // row in the History section, newest first (the page sorts),
          // the active version marked current. Restore reports the
          // version id only — the confirmation below opens from it and
          // the restore mutation fires from its onConfirm, so nothing
          // is restored unconfirmed.
          versions: versions.map(version => ({
            id: version.id,
            versionNumber: version.versionNumber,
            changeSummary: version.changeSummary
              ? truncateChangeSummary(version.changeSummary)
              : null,
            dateLabel: formatCookLogDate(version.createdAt),
            isCurrent: version.id === recipe.versionId,
          })),
          onRestoreVersionPress: (versionId: string) => {
            setRestoreError(null);
            setRestoringVersionId(versionId);
          },
          isRestorePending: restoreMutation.isPending,
        }}
        overview={{
          imageUrl: resizedImageUrl(displayRecipe.imageUrl, 1200),
          // #879: while the auto-generated image is in flight, the page
          // holds the hero box as a skeleton at the host's generation
          // aspect ratio (1536x1024 → 3/2, from the client's one
          // source of truth), so the arriving image swaps in with zero
          // layout shift.
          isImagePending,
          imageAspectRatio: GENERATED_RECIPE_IMAGE_ASPECT_RATIO,
          title: displayRecipe.title,
          description: displayRecipe.description,
          // Attribution (#609): @spudly/ui 15.1's overview carries the
          // attribution data prop (DS #945) — the client's mapping of
          // the recipe's provenance record (linked source name for a
          // URL import, identification text for a cookbook/other
          // import); undefined for every other provenance, so
          // non-imported recipes render no attribution line.
          attribution: recipeAttribution(displayRecipe.provenance),
          servingsLabel: formatServingsOverviewLabel(displayRecipe, currentServings),
          categoryLabel: recipeCategoryLabel(displayRecipe.tags),
          totalTimeLabel: formatTotalTimeLabel(
            displayRecipe.prepTimeMin,
            displayRecipe.cookTimeMin,
            displayRecipe.totalTimeMin,
          ),
          prepTimeLabel: displayRecipe.prepTimeMin
            ? `${displayRecipe.prepTimeMin}m`
            : undefined,
          cookTimeLabel: displayRecipe.cookTimeMin
            ? `${displayRecipe.cookTimeMin}m`
            : undefined,
          // Tips (#635 tranche 2): @spudly/ui 14.3's overview carries
          // plural cookingTipLabels (DS #918, replacing the singular
          // cookingTipLabel from DS #721) — one label per tip, each
          // keeping its "Tip: " lead-in, in array order; omitted
          // entirely when the version has none.
          cookingTipLabels:
            displayRecipe.tips && displayRecipe.tips.length > 0
              ? displayRecipe.tips.map(tip =>
                  i18n._({
                    id: 'recipeDetail.tipLabel',
                    message: 'Tip: {tip}',
                    values: {tip},
                  }),
                )
              : undefined,
          actionMessage,
          cookingHref: `/recipes/${recipe.id}/cook?versionId=${displayRecipe.versionId}&servings=${currentServings}`,
          onPrintPress: () => {
            printRecipe(displayRecipe);
          },
          onSharePress: () => {
            void handleShare();
          },
          editHref: canEditMetadata ? `/recipes/${recipe.id}/edit` : undefined,
          editDraftHref: canEditDraft
            ? `/recipes/${recipe.id}/versions/${displayRecipe.versionId}/edit`
            : undefined,
          onDeletePress: () => {
            setRecipeDeleteError(null);
            setConfirmingRecipeDelete(true);
          },
          lifecycle,
          onTweakManuallyPress: () => {
            tweakManualMutation.mutate();
          },
          tweakAiHref: `/recipes/${recipe.id}/tweak-ai`,
          tags: displayRecipe.tags.map(tag => ({
            id: tag.id,
            name: tag.name,
            color: tagColorNameForHex(tag.color),
          })),
          ratings,
          sharing: sharingProps,
          comments: commentsProps,
        }}
        ingredients={{
          servings: currentServings,
          onServingsChange: (servings: number) => {
            setScaleSelection({
              baseServings,
              servings,
              value: deriveScaleValue(baseServings, servings),
            });
            onServingsChange(servings);
          },
          scaleValue,
          onScaleChange: (value: string) => {
            const nextServings = servingsForMultiplier(
              baseServings,
              Number(value) as RecipeScaleMultiplier,
            );
            setScaleSelection({baseServings, servings: nextServings, value});
            onServingsChange(nextServings);
          },
          // Section/group headings ride through the shared mapper
          // (#896 tranche 3): heading rows cross with their kind and
          // their text as the label, never scaled or markable.
          ingredients: toRecipeDetailIngredients(
            displayRecipe.ingredients,
            displayRecipe.instructions,
            scaleFactor,
            missingIds,
            // #1275: per-ingredient calories/net carbs from the nutrition
            // query (same version basis as the totals panel).
            nutrition?.perIngredient,
          ),
          onIngredientPress: toggleMissing,
          loadingSubstitutions: isLoadingSubstitutions,
          substitutions: substitutions.map(substitution => ({
            ingredient: substitution.ingredient,
            suggestions: substitution.suggestions.join(', '),
          })),
        }}
        instructions={{
          // Heading rows and step titles ride through the shared
          // mapper (#896 tranche 3) so the DS page can group steps
          // under their section headings with continuous numbering.
          instructions: toRecipeDetailInstructions(displayRecipe.instructions),
        }}
        history={{
          loading: isLoadingCookLogs,
          cookLogs: cookLogs.map(log => ({
            id: log.id,
            dateLabel: formatCookLogDate(log.cookedAt),
            starRating: log.authorStarRating,
            notes: log.notes,
          })),
          onLogCookPress: () => {
            setShowCookLogForm(true);
          },
          onDeleteCookLogPress: (cookLogId: string) => {
            setCookLogDeleteError(null);
            setConfirmingCookLogDeleteId(cookLogId);
          },
          cookLogForm: showCookLogForm
            ? {
                title: i18n._({
                  id: 'recipeDetail.cookLogHeading',
                  message: 'How did it go?',
                }),
                notesPlaceholder: i18n._({
                  id: 'cookingMode.cookLogNotesPlaceholder',
                  message:
                    'Notes from this cook — what worked, what to change next time (optional)',
                }),
                secondaryLabel: i18n._({
                  id: 'recipeDetail.cookLogSkipLabel',
                  message: 'Skip',
                }),
                isPending: createCookLogMutation.isPending,
                onSkip: () => {
                  if (!createCookLogMutation.isPending) {
                    setShowCookLogForm(false);
                  }
                },
                onSubmit: values => {
                  createCookLogMutation.mutate({
                    authorStarRating: values.rating,
                    notes: values.notes,
                  });
                },
              }
            : null,
        }}
        nutrition={nutritionProps}
        recipeDeleteConfirmation={{
          open: confirmingRecipeDelete,
          onOpenChange: (open: boolean) => {
            // While the delete is in flight, dismissal (backdrop, Escape)
            // must not tear down the dialog's state under it. The view
            // also swallows close requests while pending; this guard is
            // the host's own record of the same rule.
            /* c8 ignore start -- the controlled dialog is opened by host state, so onOpenChange never reports open=true */
            if (!open && !isDeletePending) {
            /* c8 ignore stop */
              setConfirmingRecipeDelete(false);
              setRecipeDeleteError(null);
            }
          },
          title: i18n._({
            id: 'recipeDetail.deleteRecipeTitle',
            message: 'Delete recipe',
          }),
          // Deleting a component is allowed (#1063 §9): the parents
          // degrade to an unavailable line, and the confirmation says
          // so with the parent count before the user commits to it.
          description: displayRecipe.usedIn?.length
            ? i18n._({
                id: 'recipeDetail.deleteRecipeComponentDescription',
                message:
                  'Delete "{title}"? It is used as a component in {count} recipe(s): {parents}. Those recipes will show it as unavailable.',
                values: {
                  title: displayRecipe.title,
                  count: displayRecipe.usedIn.length,
                  parents: displayRecipe.usedIn
                    .map(parent => parent.title)
                    .join(', '),
                },
              })
            : i18n._({
                id: 'recipeDetail.deleteRecipeDescription',
                message: 'Delete "{title}"?',
                values: {title: displayRecipe.title},
              }),
          error: recipeDeleteError,
          confirmLabel: i18n._({
            id: 'recipeDetail.confirmDeleteLabel',
            message: 'Confirm delete',
          }),
          confirmPendingLabel: i18n._({
            id: 'recipeDetail.deletingLabel',
            message: 'Deleting…',
          }),
          pending: isDeletePending,
          onConfirm: () => {
            setRecipeDeleteError(null);
            deleteRecipe();
          },
          cancelLabel: i18n._({
            id: 'recipeDetail.cancelLabel',
            message: 'Cancel',
          }),
        }}
        cookLogDeleteConfirmation={{
          open: confirmingCookLog !== undefined,
          onOpenChange: (open: boolean) => {
            // While the delete is in flight, dismissal (backdrop, Escape)
            // must not tear down the dialog's state under it.
            /* c8 ignore start -- the controlled dialog is opened by host state, so onOpenChange never reports open=true */
            if (!open && !deleteCookLogMutation.isPending) {
            /* c8 ignore stop */
              setConfirmingCookLogDeleteId(null);
              setCookLogDeleteError(null);
            }
          },
          title: i18n._({
            id: 'recipeDetail.deleteCookLogTitle',
            message: 'Delete cook log entry',
          }),
          ...(confirmingCookLog
            ? {
                description: i18n._({
                  id: 'recipeDetail.deleteCookLogDescription',
                  message: 'Delete the cook log from {date}?',
                  values: {date: formatCookLogDate(confirmingCookLog.cookedAt)},
                }),
              }
            : {}),
          error: cookLogDeleteError,
          confirmLabel: i18n._({
            id: 'recipeDetail.confirmDeleteLabel',
            message: 'Confirm delete',
          }),
          confirmPendingLabel: i18n._({
            id: 'recipeDetail.deletingLabel',
            message: 'Deleting…',
          }),
          pending: deleteCookLogMutation.isPending,
          onConfirm: () => {
            /* c8 ignore start -- the confirm control renders only while an id is being confirmed */
            if (confirmingCookLogDeleteId) {
            /* c8 ignore stop */
              setCookLogDeleteError(null);
              deleteCookLogMutation.mutate(confirmingCookLogDeleteId);
            }
          },
          cancelLabel: i18n._({
            id: 'recipeDetail.cancelLabel',
            message: 'Cancel',
          }),
        }}
        restoreConfirmation={{
          open: restoringVersion !== undefined,
          onOpenChange: (open: boolean) => {
            // While the restore is in flight, dismissal must not tear
            // down the dialog's state under it, mirroring the delete
            // confirmations above.
            /* c8 ignore start -- the controlled dialog is opened by host state, so onOpenChange never reports open=true */
            if (!open && !restoreMutation.isPending) {
            /* c8 ignore stop */
              setRestoringVersionId(null);
              setRestoreError(null);
            }
          },
          title: i18n._({
            id: 'recipeDetail.restoreVersionTitle',
            message: 'Restore this version?',
          }),
          ...(restoringVersion
            ? {
                description: restoringVersion.changeSummary
                  ? i18n._({
                      id: 'recipeDetail.restoreVersionDescriptionWithSummary',
                      message:
                        'v{versionNumber}: {summary} becomes the current version. Meal plans, shopping lists, and API reads will serve it.',
                      values: {
                        versionNumber: restoringVersion.versionNumber,
                        summary: truncateChangeSummary(
                          restoringVersion.changeSummary,
                        ),
                      },
                    })
                  : i18n._({
                      id: 'recipeDetail.restoreVersionDescription',
                      message:
                        'v{versionNumber} becomes the current version. Meal plans, shopping lists, and API reads will serve it.',
                      values: {versionNumber: restoringVersion.versionNumber},
                    }),
              }
            : {}),
          error: restoreError,
          confirmLabel: i18n._({
            id: 'recipeDetail.restoreLabel',
            message: 'Restore',
          }),
          confirmPendingLabel: i18n._({
            id: 'recipeDetail.restoringLabel',
            message: 'Restoring…',
          }),
          // Restoring is reversible (the current version stays in the
          // history and can itself be restored), so the confirm is
          // primary, not destructive (#936).
          confirmTone: 'primary',
          pending: restoreMutation.isPending,
          onConfirm: () => {
            /* c8 ignore start -- the confirm control renders only while an id is being confirmed */
            if (restoringVersionId) {
            /* c8 ignore stop */
              setRestoreError(null);
              restoreMutation.mutate(restoringVersionId);
            }
          },
          cancelLabel: i18n._({
            id: 'recipeDetail.cancelLabel',
            message: 'Cancel',
          }),
        }}
        nutritionNotice={{
          open: nutritionErrorVisible,
          onOpenChange: (open: boolean) => {
            /* c8 ignore start -- the notice is opened by host state, so onOpenChange never reports open=true */
            if (!open) {
            /* c8 ignore stop */
              setNutritionErrorVisible(false);
            }
          },
          title: i18n._({
            id: 'recipeDetail.couldNotRefreshNutrition',
            message: 'Could not refresh nutrition',
          }),
          description: tryAgain(),
          confirmLabel: i18n._({id: 'recipeDetail.okLabel', message: 'OK'}),
          confirmTone: 'primary',
          onConfirm: () => {
            setNutritionErrorVisible(false);
          },
        }}
        />
      </>
    );
  };

  // The converted reads, layered outermost-first as one static
  // tree of real components (see SectionDataContext): each layer's
  // fallbacks render the same page with that section in its old
  // pending/failed state, so a section's read never takes the rest
  // of the page down with it — per-section boundaries, never one
  // page-level boundary (#1229).
  return (
    <CurrentUserLayer userId={session?.user.id}>
      <CookLogsLayer
        recipeId={recipe.id}
        versionId={displayRecipe.versionId}
      >
        <NutritionLayer recipeId={recipe.id}>
          <SubstitutionsLayer recipeId={recipe.id} missingNames={missingNames}>
            <HostSectionsPage renderPage={renderPage} />
          </SubstitutionsLayer>
        </NutritionLayer>
      </CookLogsLayer>
    </CurrentUserLayer>
  );
};
