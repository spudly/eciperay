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
  useAnalyticsLogger,
} from '@eciperay/client';
import type {CookLogInput, RecipeDetail} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState} from 'react';

import {UnifiedLandingPage as UnifiedLandingPageView} from '@spudly/ui';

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

export const UnifiedLandingPage = ({variant}: UnifiedLandingPageProps) => {
  const {i18n} = useLingui();
  const isSignedIn = variant === 'signed-in';
  const analyticsLogger = useAnalyticsLogger();
  const logHistoryPruneFailure = (error: unknown) => {
    analyticsLogger.warn('failed to prune a missing recipe from view history', {
      error: error instanceof Error ? error.message : String(error),
    });
  };

  // The shared public rail: the same fetch for both variants.
  const {data: railRecipes = [], isLoading: railLoading} = useQuery(
    homeRecipeRailQueryOptions(params => eciperay.recipes.listPublic(params)),
  );

  // The signed-in lead's personalized slices (never fetched for
  // guests: both queries stay disabled in the guest variant).
  const {data: recentRecipes = [], isLoading: recentLoading} = useQuery({
    ...homeRecentlyViewedRecipesQueryOptions(
      id => eciperay.recipes.get(id),
      recipeViewHistoryStorage,
      logHistoryPruneFailure,
    ),
    enabled: isSignedIn,
  });
  const today = new Date().toISOString().slice(0, 10);
  const {data: todaysMealPlan = null} = useQuery({
    ...homeTodaysMealPlanQueryOptions(
      () => eciperay.mealPlans.list(),
      id => eciperay.mealPlans.get(id),
      today,
    ),
    enabled: isSignedIn,
  });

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
        loadingRecent={recentLoading}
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
        loadingRecipeRail={railLoading}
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
