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
  makeRecipeDetail,
  makeRecipeVersionSummary,
  nutritionFacts,
  queryKeys,
  RecipeDetailPage,
  RECIPE_SCALE_MULTIPLIERS,
  recipeAttribution,
  recipeCategoryLabel,
  servingsForMultiplier,
  toRecipeDetailIngredients,
  toRecipeDetailInstructions,
  toRecipeDetailPageCommentsProps,
  truncateChangeSummary,
  useAuth,
  useRecipeCommentsProps,
  useRecipeSharingProps,
  WEB_APP_BASE_URL,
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
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useState} from 'react';
import {Alert, Share} from 'react-native';

import {eciperay} from '../../lib/api';
import {
  recipeCookHref,
  recipeEditHref,
  recipeTweakAiHref,
  recipeVersionEditHref,
} from '../../lib/deepLinks';
import {printRecipe} from '../../lib/printRecipe';
import {shareRecipe} from '../../lib/shareRecipe';

type RecipeDetailViewProps = {
  recipe: RecipeDetail;
  displayRecipe: RecipeDetail;
  /** #879: the auto-generated image may still be in flight — the page
   * renders its skeleton hero at the generated image's aspect ratio. */
  isImagePending?: boolean;
  versions: RecipeVersionSummary[];
  currentServings: number;
  scaleFactor: number;
  onServingsChange: (servings: number) => void;
  onDelete: () => void;
  onViewVersion: (versionId: string) => void;
  onEditVersion: (versionId: string) => void;
};

/**
 * The Recipe detail screen's view (#49): the design system's RecipeDetailPage
 * renders the screen — pinned chrome above a single scroll view holding every
 * section (#71) — and this component is its app-side host. Everything the page
 * must not own stays here: the recipe/version queries' results are mapped to
 * the page's per-section view-models at this boundary (version-history
 * rows mapped from the versions query, ingredient lines scaled by the
 * app's formatter, nutrition rows composed by the client's row
 * builder), and every mutation (version restore, tweak-manually,
 * rating, cook log) plus
 * the sharing and comments sections keep their state and API calls app-side —
 * sharing and comments cross as the page's data props (#438 Part 3; their host
 * logic lives in useRecipeSharingProps / useRecipeCommentsProps), and the
 * cook-log form enters through the page's form slot, rendered by the host
 * CookLogForm. Of the page's confirmation-dialog props only
 * `restoreConfirmation` is passed (#936): a version restore confirms
 * in-view and its failure surfaces in the dialog. The others stay
 * unpassed — recipe deletion confirms through the screen's RN Alert
 * (useDeleteRecipe), cook-log deletion is not offered in the app, and
 * a nutrition refresh failure raises the RN Alert below — so their
 * absence preserves the app's behavior.
 *
 * State lifetimes are mapped defensively: the tab components this page replaced
 * unmounted on every tab switch, which reset the ingredients tab's missing set
 * and closed the history tab's cook-log form. The single-scroll page never
 * unmounts its sections, so both resets hang off the displayed recipe/version
 * changing instead (see the effect below) — ingredient ids are per-version and
 * the cook-log form saves against the displayed version, so neither piece of
 * state may leak across versions. The mutations, by contrast, already lived in
 * the tab components above their forms, so hosting them here preserves their
 * semantics — with one deliberate improvement from the Recipes list rewire
 * (#197): a save still in flight when its form is cancelled and reopened now
 * shows as pending in the reopened form (the shared mutation's isPending)
 * instead of allowing a duplicate submit against an orphaned request.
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

export const RecipeDetailView = ({
  recipe,
  displayRecipe,
  isImagePending = false,
  versions,
  currentServings,
  scaleFactor,
  onServingsChange,
  onDelete,
  onViewVersion,
  onEditVersion,
}: RecipeDetailViewProps) => {
  const {i18n} = useLingui();
  const queryClient = useQueryClient();
  const {session} = useAuth();
  // The app user id from /auth/me: a recipe's `userId` is a
  // `users.id`, not the session's Supabase auth uid (#877), so
  // ownership comparisons use this id. The tab navigator already
  // runs this query under the same key, so this usually reads a
  // warm cache.
  const {data: currentUser} = useQuery({
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
    enabled: Boolean(session),
  });

  // Transient action feedback ("Version activated", "Sharing settings
  // updated"), held by the old OverviewTab and passed to its panels; the
  // page renders it from the overview view-model.
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const showActionMessage = (message: string) => {
    setActionMessage(message);
    setTimeout(() => {
      setActionMessage(null);
    }, 2500);
  };

  const invalidate = () =>
    invalidateRecipeQueries(
      queryClient,
      displayRecipe.id,
      displayRecipe.versionId,
    );

  // Sharing and comments (#438 Part 3): their queries, drafts,
  // and mutations live in the section hooks; the sections cross
  // into the page as data props at the render below.
  const sharingProps = useRecipeSharingProps(
    eciperay,
    displayRecipe,
    showActionMessage,
    {
      baseUrl: WEB_APP_BASE_URL,
      // The native share actions stay native: the view's copy intents
      // are wired to RN's Share sheet, with the labels the panel used
      // ("Share link" / "Share permalink").
      shareUrl: (url: string) => {
        void Share.share({message: url});
      },
      copyShareLinkLabel: i18n._({
        id: 'recipeSharing.copyLinkLabel',
        message: 'Share link',
      }),
      copyPermalinkLabel: i18n._({
        id: 'recipeSharing.copyPermalinkLabel',
        message: 'Share permalink',
      }),
    },
  );
  // Comments (#869, DS #1067): stripped to the page's comments
  // contract — no composer members, so no standalone comment form;
  // writing a comment happens in the log-a-cook flow below, where
  // the form's rating and comment (its notes field) submit together
  // as one cook log. The page renders the section only when the
  // recipe already has comments.
  const commentsProps = toRecipeDetailPageCommentsProps(
    useRecipeCommentsProps(eciperay, {
      recipeId: recipe.id,
      ownerUserId: recipe.userId,
    }),
  );

  // Lifecycle mutations (the old OverviewActions): version restore
  // (#936) and tweak-manually version creation. A restore failure
  // surfaces inside the restore confirmation dialog (the mutation
  // previously had no onError at all, so a failure was silent).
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
      onViewVersion(version.id);
    },
  });
  const isEditable = true;
  /* istanbul ignore next -- isEditable is unconditionally true in this host, so the null arm cannot occur */
  const lifecycle = isEditable
    ? {
        isEditable,
        isTweakPending: tweakManualMutation.isPending,
      }
    : null;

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

  // Ingredients (the old IngredientsTab): the missing set and the
  // substitutions lookup it drives stay app-side; rows are view-modeled
  // with their missing flags.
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
  const {data: substitutions = [], isFetching: isLoadingSubstitutions} =
    useQuery({
      queryKey: [...queryKeys.recipe(recipe.id), 'substitutions', missingNames],
      queryFn: () => eciperay.ai.substitutions(recipe.id, missingNames),
      enabled: missingNames.length > 0,
    });

  const baseServings = displayRecipe.servings;

  // The selected scale is host state, not a pure derivation from the
  // servings (#73): the page's custom chip renders selected with its
  // value only when the host echoes a non-preset scaleValue back, and a
  // derivation can only name presets — deriving fell back to ½× for any
  // off-preset servings, so a committed custom scale (2.5×) showed the
  // ½× chip selected while the ingredients were scaled 2.5×. The state
  // is keyed to the base and servings the selection was recorded at:
  // onScaleChange records the page's raw value alongside the servings it
  // applies, servings changes record their derivation, and a render-time
  // mismatch means the servings moved without a selection behind them
  // (the screen resets them on a version switch), so the selection
  // re-derives from the servings that actually apply.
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

  // Cook history (the old CookHistoryTab): the entries are view-modeled;
  // the form's open state, its mutation, and the form itself stay here
  // and enter through the page's form slot.
  const [showCookLogForm, setShowCookLogForm] = useState(false);
  const {data: cookLogs = [], isLoading: isLoadingCookLogs} = useQuery({
    queryKey: queryKeys.cookLogs(recipe.id, displayRecipe.versionId),
    queryFn: () => eciperay.cookLogs.list(recipe.id, displayRecipe.versionId),
  });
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

  // Nutrition (the old NutritionTab): the estimate query and its manual
  // refresh, mapped to the page's loading/unavailable/ready union.
  const [isRefreshingNutrition, setIsRefreshingNutrition] = useState(false);
  const {
    data: nutrition,
    isLoading: isLoadingNutrition,
    isFetching: isFetchingNutrition,
  } = useQuery({
    queryKey: queryKeys.nutrition(recipe.id),
    queryFn: () => eciperay.ai.nutrition(recipe.id),
  });
  const handleNutritionRefresh = async () => {
    setIsRefreshingNutrition(true);
    try {
      const next = await eciperay.ai.nutrition(recipe.id, {refresh: true});
      queryClient.setQueryData(queryKeys.nutrition(recipe.id), next);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.recipe(recipe.id),
      });
      void queryClient.invalidateQueries({queryKey: queryKeys.recipeLists()});
    } catch {
      // Not showActionMessage: that message renders in the overview at
      // the top of the page's single scroll view and clears after
      // 2.5 seconds, while the nutrition panel is the last section —
      // a user who pressed Estimate/Refresh there would likely never
      // see it. A native alert is viewport-visible regardless of
      // scroll position and stays up until dismissed.
      Alert.alert(
        i18n._({
          id: 'recipeDetail.couldNotRefreshNutrition',
          message: 'Could not refresh nutrition',
        }),
        i18n._({
          id: 'recipeDetail.pleaseTryAgain',
          message: 'Please try again.',
        }),
      );
    } finally {
      setIsRefreshingNutrition(false);
    }
  };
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

  // The tab components unmounted on every tab switch, resetting the
  // ingredients tab's missing set and closing the history tab's form.
  // The single-scroll page never unmounts sections, so both resets hang
  // off the displayed recipe/version changing: the missing set holds
  // per-version ingredient ids (a mark on one version must never flag
  // another version's rows or drive its substitutions lookup), and an
  // open cook-log form saves against the displayed version, so it
  // closes rather than submitting against a version picked after it
  // was opened. Within one displayed version the form still closes
  // only through its own paths (Cancel/success), as before.
  useEffect(() => {
    setMissingIds(current => (current.size === 0 ? current : new Set()));
    setShowCookLogForm(false);
  }, [displayRecipe.id, displayRecipe.versionId]);

  const canEditDraft = canEditDraftVersion(displayRecipe.versionId, versions);
  // Creating a draft clones the ACTIVE version (the server's createVersion
  // always clones it), so the chip is only offered while the active version
  // is the one on display — on an archived version it would silently draft
  // from a version the user is not looking at. The selection check closes
  // the window where an archived version is selected but its detail has
  // not replaced displayRecipe yet (still loading, or the fetch failed):
  // the display alone would still read as the active version then.
  const canEditMetadata = canEditActiveRecipeMetadata(
    displayRecipe.versionId,
    recipe.versionId,
    versions,
  );

  // Recipe warnings (#643 warnings tranche): owners see warnings
  // about a recipe whenever they view it; non-owners never see them.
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

  // No flex wrapper around the page (#815): RecipeDetailPage's own
  // root is the bounded flex frame, and the screen's navigation
  // container bounds it directly — the same direct composition the
  // screen's loading state already uses for this page.
  return (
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
        dateLabel: new Date(version.createdAt).toLocaleDateString(
          undefined,
          {year: 'numeric', month: 'short', day: 'numeric'},
        ),
        isCurrent: version.id === recipe.versionId,
      })),
      onRestoreVersionPress: (versionId: string) => {
        setRestoreError(null);
        setRestoringVersionId(versionId);
      },
      isRestorePending: restoreMutation.isPending,
    }}
    restoreConfirmation={{
      open: restoringVersion !== undefined,
      onOpenChange: (open: boolean) => {
        // While the restore is in flight, dismissal must not tear
        // down the dialog's state under it.
        /* istanbul ignore else -- the DS dialog blocks a pending restore's dismissal before this callback fires (the pending-restore test presses Cancel and this callback is never invoked), so the guard's false arm cannot be driven through the UI */
        if (!open && !restoreMutation.isPending) {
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
        /* istanbul ignore else -- the confirm action exists only on the open restore dialog, which requires a selected version */
        if (restoringVersionId) {
          setRestoreError(null);
          restoreMutation.mutate(restoringVersionId);
        }
      },
      cancelLabel: i18n._({
        id: 'recipeDetail.cancelLabel',
        message: 'Cancel',
      }),
    }}
    overview={{
      imageUrl: displayRecipe.imageUrl,
      // #879: while the auto-generated image is in flight, the page
      // holds the hero box as a skeleton at the host's generation
      // aspect ratio (1536x1024 → 3/2, from the client's one source
      // of truth), so the arriving image swaps in with zero layout
      // shift.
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
      cookingHref: recipeCookHref(
        recipe.id,
        displayRecipe.versionId,
        currentServings,
      ),
      onPrintPress: () => {
        void printRecipe(displayRecipe);
      },
      onSharePress: () => {
        // #534: share an Eciperay link, not recipe text — obtain the
        // share link first for private/unlisted recipes (the server
        // mints a token on first use for a private recipe, without
        // changing its visibility); public recipes need no token.
        void (async () => {
          try {
            const shareToken =
              displayRecipe.visibility === 'public'
                ? undefined
                : (await eciperay.recipes.getShareLink(displayRecipe.id))
                    .shareToken;
            await shareRecipe(displayRecipe, {shareToken});
          } catch {
            Alert.alert(
              i18n._({
                id: 'recipeDetail.couldNotShareRecipe',
                message: 'Could not share recipe',
              }),
            );
          }
        })();
      },
      editHref: canEditMetadata ? recipeEditHref(recipe.id) : undefined,
      editDraftHref: canEditDraft
        ? recipeVersionEditHref(recipe.id, displayRecipe.versionId)
        : undefined,
      onDeletePress: onDelete,
      lifecycle,
      onTweakManuallyPress: () => {
        tweakManualMutation.mutate();
      },
      tweakAiHref: recipeTweakAiHref(recipe.id),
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
      // Heading rows and step titles ride through the shared mapper
      // (#896 tranche 3) so the DS page can group steps under their
      // section headings with continuous numbering.
      instructions: toRecipeDetailInstructions(displayRecipe.instructions),
    }}
    history={{
      loading: isLoadingCookLogs,
      cookLogs: cookLogs.map(log => ({
        id: log.id,
        dateLabel: new Date(log.cookedAt).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
        starRating: log.authorStarRating,
        notes: log.notes,
      })),
      onLogCookPress: () => {
        setShowCookLogForm(true);
      },
      cookLogForm: showCookLogForm
        ? {
            notesPlaceholder: i18n._({
              id: 'cookingMode.cookLogNotesPlaceholder',
              message:
                'Notes from this cook — what worked, what to change next time (optional)',
            }),
            isPending: createCookLogMutation.isPending,
            onSkip: () => {
              setShowCookLogForm(false);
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
    />
  );
};
