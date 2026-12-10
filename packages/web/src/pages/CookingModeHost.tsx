import {
  CookingModePage,
  buildCookingModeSteps,
  formatScaledIngredientLine,
  formatServingsLabel,
  invalidateRecipeQueries,
  queryKeys,
  resolveRecipeServings,
  scaleFactorFromServings,
  sortIngredientsByInstructionUse,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useState} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import type {CookLogInput} from '@eciperay/types';

import {eciperay} from '../lib/api.js';


/**
 * Cooking mode host: feeds the @eciperay/client CookingModePage
 * (#997, migrated from @spudly/ui under DS #1137; host copy moved
 * to @eciperay/client in #1033) the recipe's
 * steps, scaled ingredients, and cook-log form data, and wires
 * its prev / next / done callbacks to the host's step state,
 * keyboard navigation, and router.
 *
 * The cook-log form (#664, following the #687 pattern on
 * RecipeDetailPage/RecipesPage): the DS CookingModePage renders the form itself
 * (its dark RatingForm variant) from the `cookLogForm` data prop below,
 * replacing the step view while the prop is present. The host keeps only the
 * open state, the mutation, and navigation.
 */
export const CookingModeHost = () => {
  const {i18n} = useLingui();
  const {recipeId = ''} = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [showCookLogForm, setShowCookLogForm] = useState(false);

  const {data: recipe, isLoading} = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
    enabled: recipeId.length > 0,
  });

  const versionId = searchParams.get('versionId') ?? recipe?.versionId ?? '';

  const {data: versionRecipe} = useQuery({
    queryKey: queryKeys.version(recipeId, versionId),
    queryFn: () => eciperay.versions.get(recipeId, versionId),
    enabled:
      recipeId.length > 0 &&
      versionId.length > 0 &&
      versionId !== recipe?.versionId,
  });

  const displayRecipe =
    versionRecipe && recipe
      ? {
          ...recipe,
          title: versionRecipe.title,
          description: versionRecipe.description,
          servings: versionRecipe.servings,
          prepTimeMin: versionRecipe.prepTimeMin,
          cookTimeMin: versionRecipe.cookTimeMin,
          totalTimeMin: versionRecipe.totalTimeMin,
          ingredients: versionRecipe.ingredients,
          instructions: versionRecipe.instructions,
          versionId: versionRecipe.id,
        }
      : recipe;

  const steps = [...(displayRecipe?.instructions ?? [])].sort(
    (a, b) => a.stepNumber - b.stepNumber,
  );
  // Heading rows (#896) are never a stoppable step: the DS page's
  // stepIndex counts step rows only, so the host's bounds do too.
  const stepCount = steps.filter(step => step.kind !== 'heading').length;
  const servings = resolveRecipeServings(
    searchParams.get('servings'),
    displayRecipe?.servings ?? 1,
  );
  const scaleFactor = displayRecipe
    ? scaleFactorFromServings(displayRecipe.servings, servings)
    : 1;

  const cookLogMutation = useMutation({
    mutationFn: (input: CookLogInput) =>
      eciperay.cookLogs.create(recipeId, versionId, input),
    onSuccess: async () => {
      await invalidateRecipeQueries(queryClient, recipeId, versionId);
      void navigate(-1);
    },
  });

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (showCookLogForm) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setStep(s => Math.max(0, Math.min(s + 1, stepCount - 1)));
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setStep(s => Math.max(s - 1, 0));
      }
      if (e.key === 'Escape') {
        setShowCookLogForm(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [stepCount, showCookLogForm]);

  // Hold the whole cooking view — including the Done path and the cook
  // log form — on the DS page's loading skeleton (#667) until the recipe
  // has loaded. Before it resolves, versionId can still be empty (no
  // ?versionId= param), and a cook log submitted in that window posts to
  // an empty-version URL and is silently lost (#247).
  if (isLoading || !recipe) {
    return (
      <CookingModePage
        loading
        recipeTitle=""
        steps={[]}
        stepIndex={0}
        ingredients={null}
        cookLogForm={null}
        /* c8 ignore next 3 -- the DS page renders only a loading skeleton while `loading` and never invokes these callbacks; they are required props whose live counterparts are the ones below */
        onDone={() => {
          setShowCookLogForm(true);
        }}
        /* c8 ignore next 3 -- same loading-skeleton case as onDone above */
        onPrev={() => {
          setStep(s => Math.max(s - 1, 0));
        }}
        /* c8 ignore next 3 -- same loading-skeleton case as onDone above */
        onNext={() => {
          setStep(s => Math.max(0, Math.min(s + 1, stepCount - 1)));
        }}
      />
    );
  }

  return (
    <CookingModePage
      /* c8 ignore next -- displayRecipe is always set here: the loading return above handles the no-recipe case, so the empty-title arm cannot be reached */
      recipeTitle={displayRecipe ? displayRecipe.title : ''}
      steps={buildCookingModeSteps(
        steps,
        /* c8 ignore next -- same guard as above: displayRecipe is always set past the loading return, so the ?? fallback cannot be reached */
        displayRecipe?.ingredients ?? [],
        scaleFactor,
        {
          miseEnPlace: i18n._({
            id: 'cookingMode.miseEnPlaceHeading',
            message: 'Mise en place',
          }),
          forThisStep: i18n._({
            id: 'cookingMode.stepIngredientsHeading',
            message: 'For this step',
          }),
        },
      )}
      stepIndex={step}
      ingredients={
        /* c8 ignore start -- displayRecipe is always set past the loading return above, so the null arm of this ternary cannot be reached */
        displayRecipe
        /* c8 ignore stop */
          ? {
              heading:
                scaleFactor === 1
                  ? i18n._({
                      id: 'cookingMode.ingredientsHeading',
                      message: 'Ingredients ({label})',
                      values: {label: formatServingsLabel(servings)},
                    })
                  : i18n._({
                      id: 'cookingMode.ingredientsHeadingScaled',
                      message: 'Ingredients (scaled to {label})',
                      values: {label: formatServingsLabel(servings)},
                    }),
              lines: sortIngredientsByInstructionUse(displayRecipe.ingredients, displayRecipe.instructions).map(
                ingredient =>
                  formatScaledIngredientLine(ingredient, scaleFactor),
              ),
            }
          : null
      }
      cookLogForm={
        showCookLogForm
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
              isPending: cookLogMutation.isPending,
              onSkip: () => {
                void navigate(-1);
              },
              onSubmit: values => {
                cookLogMutation.mutate({
                  authorStarRating: values.rating,
                  notes: values.notes,
                });
              },
            }
          : null
      }
      onDone={() => {
        setShowCookLogForm(true);
      }}
      onPrev={() => {
        setStep(s => Math.max(s - 1, 0));
      }}
      onNext={() => {
        setStep(s => Math.max(0, Math.min(s + 1, stepCount - 1)));
      }}
    />
  );
};
