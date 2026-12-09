import {
  buildRecipePath,
  formatCondensedNutritionParts,
  formatSatietyLabel,
  formatYieldLabel,
  getDisplayRating,
  homeRecentlyViewedRecipesQueryOptions,
  invalidateRecipeQueries,
  resizedImageUrl,
  useAnalyticsLogger,
} from '@eciperay/client';
import type {CookLogInput, RecipeDetail} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState} from 'react';

import {HomePage as HomePageView} from '@spudly/ui';

import {eciperay} from '../lib/api.js';
import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage.js';

/**
 * The subtitle for a Home recently-viewed row: the same composition the Recipes
 * page rows use (servings · time · condensed nutrition · satiety, no rating
 * segment — the DS page renders the rating itself as the row's log-cook
 * stars).
 */
const formatHomeRecipeSubtitle = (recipe: RecipeDetail) =>
  `${formatYieldLabel(recipe)}${(recipe.cookTimeMin ?? recipe.totalTimeMin) ? ` · ${recipe.cookTimeMin ?? recipe.totalTimeMin} min` : ''} · ${[
    ...formatCondensedNutritionParts(recipe),
    formatSatietyLabel(recipe.satietyScore, recipe.nutritionStatus),
  ].join(' · ')}`;

/**
 * The cook-log form for a Home row whose stars were pressed (#532, #722):
 * DS HomePage renders the shared recipe rows and reports the press through
 * onLogCookPress; since @spudly/ui 14.4.0 the page also renders the form
 * itself (its light RatingForm) as the open row's accessory from the
 * `cookLogForm` data prop (#930, following the #687 pattern on RecipesPage),
 * so the host supplies only the open state, the mutation, and the form's
 * data — no host-rendered form UI remains.
 */
// The Home page's page-unique copy flows through the Lingui catalogs
// (#465 tranche 6: explicit ids `home.title` / `home.subtitle` /
// `home.browseLabel` / `home.addLabel` / `home.sharedWithMeLabel` /
// `home.recipesSectionTitle` / `home.emptyMessage`) instead of the
// shared `@eciperay/client` homeCopy constants.
export const HomePage = () => {
  const {i18n} = useLingui();
  const analyticsLogger = useAnalyticsLogger();
  const logHistoryPruneFailure = (error: unknown) => {
    analyticsLogger.warn('failed to prune a missing recipe from view history', {
      error: error instanceof Error ? error.message : String(error),
    });
  };
  const {data: recipes = [], isLoading} = useQuery(
    homeRecentlyViewedRecipesQueryOptions(
      id => eciperay.recipes.get(id),
      recipeViewHistoryStorage,
      logHistoryPruneFailure,
    ),
  );

  // The row whose log-cook form is open (#532): pressing a row's
  // stars in the DS page opens the form for that recipe. DS 14.4's
  // HomePage renders ONE expanded form from the `cookLogForm` data
  // prop (#930), so a single open recipe id is all the state there is —
  // opening a second row's form closes the first.
  const [openCookLogId, setOpenCookLogId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const openRecipe = recipes.find(recipe => recipe.id === openCookLogId);

  const closeCookLog = () => {
    setOpenCookLogId(null);
  };

  // A form-session token, mirroring the Recipes page host: each opening
  // of the form mints one, and a save carries the token of the form that
  // submitted it. A save completing after its form was replaced must not
  // close the replacement (invalidation always runs).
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

  // Reconcile the open form with the rows actually in the list: when its
  // recipe leaves the list, the form closes, so a recipe that later
  // returns comes back closed.
  useEffect(() => {
    if (
      openCookLogId !== null &&
      !recipes.some(recipe => recipe.id === openCookLogId)
    ) {
      setOpenCookLogId(null);
    }
  }, [recipes, openCookLogId]);

  return (
    <HomePageView
      title={i18n._({id: 'home.title', message: 'Welcome to Eciperay'})}
      subtitle={i18n._({
        id: 'home.subtitle',
        message: 'Everything you’re cooking, all in one place',
      })}
      browseLabel={i18n._({
        id: 'home.browseLabel',
        message: 'Browse Recipes',
      })}
      addLabel={i18n._({id: 'home.addLabel', message: 'Add Recipe'})}
      sharedWithMeLabel={i18n._({
        id: 'home.sharedWithMeLabel',
        message: 'Shared with me',
      })}
      recipesTitle={i18n._({
        id: 'home.recipesSectionTitle',
        message: 'Recently viewed',
      })}
      emptyMessage={i18n._({
        id: 'home.emptyMessage',
        message: 'Nothing here yet — recipes you peek at will line up here for next time.',
      })}
      loading={isLoading}
      recipes={recipes.map(recipe => ({
        id: recipe.id,
        href: buildRecipePath(recipe),
        title: recipe.title,
        subtitle: formatHomeRecipeSubtitle(recipe),
        rating: getDisplayRating(recipe),
        imageUrl: resizedImageUrl(recipe.imageUrl, 400),
      }))}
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
      browseHref="/recipes"
      addHref="/add"
      sharedWithMeHref="/recipes"
    />
  );
};
