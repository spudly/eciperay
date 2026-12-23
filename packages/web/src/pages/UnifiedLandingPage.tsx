import {
  buildRecipePath,
  formatCondensedNutritionParts,
  formatSatietyLabel,
  formatYieldLabel,
  getDisplayRating,
  homeRecipeRailQueryOptions,
  homeRecentlyViewedRecipesQueryOptions,
  homeTodaysMealPlanQueryOptions,
  invalidateRecipeQueries,
  resizedImageUrl,
  resolveRecipeBylineAuthor,
  UNIFIED_LANDING_FEATURES,
  UNIFIED_LANDING_FEATURES_TITLE,
  UNIFIED_LANDING_RAIL_EMPTY_MESSAGE,
  UNIFIED_LANDING_RAIL_TITLE,
  UNIFIED_LANDING_SIGN_IN_CTA,
  UNIFIED_LANDING_TODAYS_MEAL_PLAN_TITLE,
  UnifiedLandingPage as UnifiedLandingPageView,
  useAnalyticsLogger,
  type HomeTodaysMealPlan,
} from '@eciperay/client';
import type {
  CookLogInput,
  PublicRecipeDiscoveryItem,
  RecipeDetail,
} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useEffect, useRef, useState} from 'react';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {StaticPageHead} from '../components/StaticPageHead.js';
import {eciperay} from '../lib/api.js';
import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage.js';

/**
 * The unified landing host (#832): ONE host for Eciperay's `/`
 * surface, rendering the design system's UnifiedLandingPage for
 * both auth variants — Stephen's 2026-12-03 decisions:
 *
 * - Guest lead: the hero (the existing `landing.heroTitle` /
 *   `landing.heroSubtitle` Lingui strings) with sign-in / sign-up
 *   CTAs as real links.
 * - Signed-in lead: PERSONALIZED — today's meal plan (the
 *   tranche-1 `homeTodaysMealPlanQueryOptions`) plus the user's
 *   recent recipes (the tranche-1 recently-viewed query, with the
 *   cook-log form contract the retired HomePage host carried,
 *   #532/#722/#930).
 * - Shared sections, both variants: the public recipe rail
 *   (public-only for everyone, highest-rated first with recency
 *   as tiebreak — the tranche-1 `homeRecipeRailQueryOptions`)
 *   and the five feature showcases from @eciperay/client's
 *   unifiedLandingCopy, passed as the page's ONE `features`
 *   array (Tweak, import, meal planning, the meal cook mode
 *   timeline #964, MCP).
 *
 * This host replaces the retired HomeEntry fork (DS LandingPage
 * for guests via MarketingLandingPage, DS HomePage for signed-in
 * users via HomePage): HomeEntry now picks only the variant.
 * Chrome stays with the one AppShell (#620) — it supplies the
 * header, the shared BigFooter, and the consent/install banners,
 * so this page passes no footer/banner props. All styling lives
 * in @spudly/ui; the host wires data and copy only.
 */

const formatRecentRecipeSubtitle = (recipe: RecipeDetail) =>
  `${formatYieldLabel(recipe)}${(recipe.cookTimeMin ?? recipe.totalTimeMin) ? ` · ${recipe.cookTimeMin ?? recipe.totalTimeMin} min` : ''} · ${[
    ...formatCondensedNutritionParts(recipe),
    formatSatietyLabel(recipe.satietyScore, recipe.nutritionStatus),
  ].join(' · ')}`;

export type UnifiedLandingPageProps = {
  variant: 'guest' | 'signed-in';
};

type UnifiedLandingViewProps = UnifiedLandingPageProps & {
  railRecipes: PublicRecipeDiscoveryItem[];
  recentRecipes: RecipeDetail[];
  todaysMealPlan: HomeTodaysMealPlan | null;
  loadingRail: boolean;
  loadingRecent: boolean;
};

/**
 * The landing view itself: copy, item mappings, and the cook-log
 * composition over already-loaded data. The data arrives from the
 * suspense content components below (or, while a read is in
 * flight, from the Suspense fallback's empty + loading stand-in),
 * so this component owns no reads — the cook-log mutation and its
 * open-form state stay here (interactive state does not convert,
 * #1229).
 */
const UnifiedLandingView = ({
  variant,
  railRecipes,
  recentRecipes,
  todaysMealPlan,
  loadingRail,
  loadingRecent,
}: UnifiedLandingViewProps) => {
  const {i18n} = useLingui();
  const isSignedIn = variant === 'signed-in';

  // The cook-log form for a recent row whose stars were pressed
  // (#532): the DS page renders the form itself (its light
  // RatingForm) as the open row's accessory from the `cookLogForm`
  // data prop (#930), so the host supplies only the open state,
  // the mutation, and the form's data.
  const [openCookLogId, setOpenCookLogId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const openRecipe = recentRecipes.find(recipe => recipe.id === openCookLogId);
  const closeCookLog = () => {
    setOpenCookLogId(null);
  };
  // A form-session token: each opening mints one, and a save
  // carries the token of the form that submitted it, so a save
  // completing after its form was replaced does not close the
  // replacement (invalidation always runs).
  const openFormSessionRef = useRef(0);
  const createCookLogMutation = useMutation({
    mutationFn: ({
      input,
      recipe,
    }: {
      input: CookLogInput;
      recipe: RecipeDetail;
      session: number;
    }) => eciperay.cookLogs.create(recipe.id, recipe.versionId, input),
    onSuccess: async (_data, variables) => {
      await invalidateRecipeQueries(
        queryClient,
        variables.recipe.id,
        variables.recipe.versionId,
      );
      if (openFormSessionRef.current === variables.session) {
        closeCookLog();
      }
    },
  });
  useEffect(() => {
    if (
      openCookLogId !== null &&
      !recentRecipes.some(recipe => recipe.id === openCookLogId)
    ) {
      setOpenCookLogId(null);
    }
  }, [recentRecipes, openCookLogId]);

  return (
    <>
      {isSignedIn ? null : <StaticPageHead path="/" />}
      <UnifiedLandingPageView
        variant={variant}
        heroTitle={i18n._({
          id: 'landing.heroTitle',
          message: 'Every recipe you love, in one place — ready when you are',
        })}
        heroSubtitle={i18n._({
          id: 'landing.heroSubtitle',
          message:
            'Clip a recipe from anywhere, make it your own, and share the keepers with friends or the whole community.',
        })}
        signInCta={{label: UNIFIED_LANDING_SIGN_IN_CTA, href: '/login'}}
        signUpCta={{
          label: i18n._({id: 'landing.signUpCta', message: 'Sign up free'}),
          href: '/signup',
        }}
        title={i18n._({id: 'home.title', message: 'Welcome to Eciperay'})}
        subtitle={i18n._({
          id: 'home.subtitle',
          message: 'Everything you’re cooking, all in one place',
        })}
        todaysMealPlanTitle={UNIFIED_LANDING_TODAYS_MEAL_PLAN_TITLE}
        todaysMealPlan={
          todaysMealPlan
            ? {
                planTitle: todaysMealPlan.plan.title,
                entries: todaysMealPlan.entries.map(entry => ({
                  id: entry.id,
                  title: entry.title,
                  ...(entry.type === 'meal'
                    ? {subtitle: `${entry.recipeCount} recipes`}
                    : {}),
                  href:
                    entry.type === 'meal'
                      ? `/meals/${entry.mealId}`
                      : buildRecipePath({id: entry.recipeId, title: entry.title}),
                })),
              }
            : null
        }
        recentTitle={i18n._({
          id: 'home.recipesSectionTitle',
          message: 'Recently viewed',
        })}
        recentEmptyMessage={i18n._({
          id: 'home.emptyMessage',
          message:
            'Nothing here yet — recipes you peek at will line up here for next time.',
        })}
        recentRecipes={recentRecipes.map(recipe => ({
          id: recipe.id,
          href: buildRecipePath(recipe),
          title: recipe.title,
          subtitle: formatRecentRecipeSubtitle(recipe),
          rating: getDisplayRating(recipe),
          imageUrl: resizedImageUrl(recipe.imageUrl, 400),
        }))}
        loadingRecent={loadingRecent}
        onLogCookPress={recipeId => {
          openFormSessionRef.current += 1;
          setOpenCookLogId(recipeId);
        }}
        cookLogForm={
          openRecipe
            ? {
                recipeId: openRecipe.id,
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
                    closeCookLog();
                  }
                },
                onSubmit: values => {
                  createCookLogMutation.mutate({
                    input: {
                      authorStarRating: values.rating,
                      notes: values.notes,
                    },
                    recipe: openRecipe,
                    session: openFormSessionRef.current,
                  });
                },
              }
            : null
        }
        recipeRailTitle={UNIFIED_LANDING_RAIL_TITLE}
        recipeRailEmptyMessage={UNIFIED_LANDING_RAIL_EMPTY_MESSAGE}
        loadingRecipeRail={loadingRail}
        recipeRail={railRecipes.map(recipe => ({
          id: recipe.id,
          slug: recipe.slug,
          title: recipe.title,
          imageUrl: resizedImageUrl(recipe.imageUrl, 600),
          communityRating: recipe.communityRating?.average ?? null,
          // The rail card's byline follows Stephen's provenance rule
          // (#1132): provenance author for imported recipes, the owner
          // only for originals, no byline otherwise.
          authorDisplayName: resolveRecipeBylineAuthor(recipe),
          href: `/recipe/${recipe.id}/${recipe.slug}`,
        }))}
        featuresTitle={UNIFIED_LANDING_FEATURES_TITLE}
        features={UNIFIED_LANDING_FEATURES}
      />
    </>
  );
};

/**
 * The guest content (#1229 tranche 5): the shared public rail read,
 * converted to `useSuspenseQuery`. Guests fetch nothing else, so
 * this component — rendered only for the guest variant — calls the
 * one ungated hook; the signed-in personalized reads live in their
 * own component below. A failure throws to the section's
 * QueryErrorBoundary in the host instead of the old silent empty
 * rail.
 */
const GuestLandingContent = () => {
  const {data: railRecipes} = useSuspenseQuery(
    homeRecipeRailQueryOptions(params => eciperay.recipes.listPublic(params)),
  );

  return (
    <UnifiedLandingView
      variant="guest"
      railRecipes={railRecipes}
      recentRecipes={[]}
      todaysMealPlan={null}
      loadingRail={false}
      loadingRecent={false}
    />
  );
};

/**
 * The signed-in content (#1229 tranche 5): the shared public rail
 * plus the personalized lead's two server-visible reads, converted
 * to `useSuspenseQuery`. The old `enabled: isSignedIn` gates are
 * restructured, not swapped (#1229 constraint: no gated suspense
 * queries) — this component renders only in the signed-in variant
 * (a conditionally rendered child), so its hooks are ungated.
 *
 * The recently-viewed read is the deliberate exception: it stays a
 * plain `useQuery` (#1317). Its data is browser-local history — the
 * SSR loader never prefetches it and its server-resolved empty
 * result is excluded from dehydration (#1380) — so a suspense read
 * resolves on the server (empty history, settled empty section)
 * but suspends on the client's first render, which falls back to
 * the host's loading stand-in (skeleton rows, empty rail, no meal
 * plan). That fallback's HTML can never match the server's settled
 * HTML, and hydrating it threw production React error #418 on `/`
 * for signed-in viewers. As a plain query, both first renders show
 * this slice in its loading state and the client's own fetch
 * populates it after hydration, as it did before the suspense
 * conversion. The query keeps its per-recipe pruning contract (its
 * queryFn swallows a missing recipe's failure and prunes it from
 * history instead of rejecting), so only a rail or meal-plan
 * failure reaches the host's QueryErrorBoundary.
 */
const SignedInLandingContent = () => {
  const analyticsLogger = useAnalyticsLogger();
  const logHistoryPruneFailure = (error: unknown) => {
    analyticsLogger.warn('failed to prune a missing recipe from view history', {
      error: error instanceof Error ? error.message : String(error),
    });
  };

  const {data: railRecipes} = useSuspenseQuery(
    homeRecipeRailQueryOptions(params => eciperay.recipes.listPublic(params)),
  );
  const {data: recentRecipes, isLoading: isLoadingRecent} = useQuery(
    homeRecentlyViewedRecipesQueryOptions(
      id => eciperay.recipes.get(id),
      recipeViewHistoryStorage,
      logHistoryPruneFailure,
    ),
  );
  const today = new Date().toISOString().slice(0, 10);
  const {data: todaysMealPlan} = useSuspenseQuery(
    homeTodaysMealPlanQueryOptions(
      () => eciperay.mealPlans.list(),
      id => eciperay.mealPlans.get(id),
      today,
    ),
  );

  return (
    <UnifiedLandingView
      variant="signed-in"
      railRecipes={railRecipes}
      recentRecipes={recentRecipes ?? []}
      todaysMealPlan={todaysMealPlan}
      loadingRail={false}
      loadingRecent={isLoadingRecent}
    />
  );
};

export const UnifiedLandingPage = ({variant}: UnifiedLandingPageProps) => {
  const isSignedIn = variant === 'signed-in';

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => (
            <RouteErrorView
              isNotFound={false}
              action={{label: 'Try again', onPress: retry}}
            />
          )}
        >
          {/* The DS page is one section (it renders both variants
              from the one view), so the host's one boundary covers
              the section, and the Suspense fallback renders the
              view in its loading state — empty lists with the
              loading flags on — exactly as the old isLoading gates
              presented it while the reads were in flight. */}
          <Suspense
            fallback={
              <UnifiedLandingView
                variant={variant}
                railRecipes={[]}
                recentRecipes={[]}
                todaysMealPlan={null}
                loadingRail
                loadingRecent={isSignedIn}
              />
            }
          >
            {isSignedIn ? <SignedInLandingContent /> : <GuestLandingContent />}
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
