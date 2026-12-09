import {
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
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {CookingModePage} from '@spudly/ui';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useState} from 'react';
import KeepAwake from 'react-native-keep-awake';
import type {CookLogInput} from '@eciperay/types';

import {useSwipeNav} from '../components/cooking/CookingModeParts';
import {eciperay} from '../lib/api';
import type {RecipesStackParamList} from '../navigation/types';

type CookingProps = NativeStackScreenProps<
  RecipesStackParamList,
  'CookingMode'
>;

export const CookingModeScreen = ({route, navigation}: CookingProps) => {
  const {i18n} = useLingui();
  const {
    recipeId,
    versionId: versionIdParam,
    servings: servingsOverride,
  } = route.params;
  const [step, setStep] = useState(0);
  const [showCookLogForm, setShowCookLogForm] = useState(false);
  const queryClient = useQueryClient();

  const {data: recipe, isLoading} = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
  });

  const versionId = versionIdParam ?? recipe?.versionId ?? '';

  const {data: versionRecipe} = useQuery({
    queryKey: queryKeys.version(recipeId, versionId),
    queryFn: () => eciperay.versions.get(recipeId, versionId),
    enabled:
      recipeId.length > 0 &&
      versionId.length > 0 &&
      recipe !== undefined &&
      versionId !== recipe.versionId,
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

  useEffect(() => {
    KeepAwake.activate();
    return () => {
      KeepAwake.deactivate();
    };
  }, []);

  const steps = [...(displayRecipe?.instructions ?? [])].sort(
    (a, b) => a.stepNumber - b.stepNumber,
  );
  // Heading rows (#896) are never a stoppable step: the DS page's
  // stepIndex counts step rows only, so the host's bounds do too.
  const stepCount = steps.filter(step => step.kind !== 'heading').length;
  const servings = resolveRecipeServings(
    servingsOverride,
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
      navigation.goBack();
    },
  });

  const goNext = () => {
    setStep(s => Math.min(s + 1, stepCount - 1));
  };
  const goPrev = () => {
    setStep(s => Math.max(s - 1, 0));
  };
  const {onStart, onEnd} = useSwipeNav(goNext, goPrev);

  // Hold the whole cooking view — including the Done path and the cook
  // log form — on the DS page's loading skeleton (#667) until the recipe
  // has loaded. Before it resolves, versionId can still be empty (no
  // versionId route param), and a cook log submitted in that window
  // posts to an empty-version URL and is silently lost (#247).
  if (isLoading || !recipe) {
    return (
        <CookingModePage
          onResponderGrant={onStart}
          onResponderRelease={onEnd}
          loading
          recipeTitle=""
          steps={[]}
          stepIndex={0}
          ingredients={null}
          cookLogForm={null}
          onPrev={goPrev}
          onNext={goNext}
          onDone={
            /* istanbul ignore next -- the loading page renders no Done control (pinned by the #247 regression test), so this callback cannot fire while loading */
            () => {
              setShowCookLogForm(true);
            }
          }
        />
    );
  }

  // The DS CookingModePage composes the step overlay, the scaled-ingredients
  // panel, the progress dots and prev/next nav; the host supplies the step
  // state, the pre-composed ingredients heading/lines (scaling + formatting
  // stay host-side), and the callbacks; the swipe handlers cross as the page's own responder props (DS #1046, @spudly/ui 17).
  // Per-step ingredients (#643 tranche 3): buildCookingModeSteps derives
  // each step's own panel from its ingredientReferences — a recipe with
  // no links leaves the field absent and keeps the page-level panel
  // below on every step; meal cook mode is not covered here because
  // MealCookPlan steps carry no ingredientReferences.
  // The cook-log form (#664, following the #687 pattern on
  // RecipeDetailPage/RecipesPage): the page renders the form itself (its
  // dark RatingForm variant) from the `cookLogForm` data prop, replacing
  // the step view while the prop is present; the host keeps only the open
  // state, the mutation, and navigation.
  return (
      <CookingModePage
        onResponderGrant={onStart}
        onResponderRelease={onEnd}
        recipeTitle={/* istanbul ignore next -- the loading gate above returns until the recipe loads, so displayRecipe is always defined in this render */ displayRecipe?.title ?? ''}
        steps={buildCookingModeSteps(
          steps,
          /* istanbul ignore next -- same loading gate: displayRecipe is always defined in this render */ displayRecipe?.ingredients ?? [],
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
          /* istanbul ignore next -- same loading gate: displayRecipe is always defined in this render, so the null arm cannot occur */
          displayRecipe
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
                notesPlaceholder: i18n._({
                  id: 'cookingMode.cookLogNotesPlaceholder',
                  message:
                    'Notes from this cook — what worked, what to change next time (optional)',
                }),
                isPending: cookLogMutation.isPending,
                onSkip: navigation.goBack,
                onSubmit: values => {
                  cookLogMutation.mutate({
                    authorStarRating: values.rating,
                    notes: values.notes,
                  });
                },
              }
            : null
        }
        onPrev={goPrev}
        onNext={goNext}
        onDone={() => {
          setShowCookLogForm(true);
        }}
      />
  );
};
