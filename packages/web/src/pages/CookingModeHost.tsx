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
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {
  Suspense,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import type {CookLogInput} from '@eciperay/types';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

type Recipe = Awaited<ReturnType<typeof eciperay.recipes.get>>;
type RecipeVersion = Awaited<ReturnType<typeof eciperay.versions.get>>;

/* c8 ignore next -- the loading view renders only the DS page's loading skeleton, which never invokes these callbacks */
const noopStepAction = () => undefined;

/**
 * The cooking view's loading state: the DS page's loading skeleton
 * (#667), rendered as the Suspense fallback while a read is in
 * flight and directly by the host when the route carries no recipe
 * id (the old disabled query's endless pending state). Holding the
 * whole view — including the Done path and the cook log form — on
 * the skeleton until the recipe has loaded keeps a cook log from
 * being submitted against an empty version id (#247).
 */
const CookingModeLoadingView = () => (
  <CookingModePage
    loading
    recipeTitle=""
    steps={[]}
    stepIndex={0}
    ingredients={null}
    cookLogForm={null}
    onDone={noopStepAction}
    onPrev={noopStepAction}
    onNext={noopStepAction}
  />
);

type CookingModeViewProps = {
  recipe: Recipe;
  versionRecipe: RecipeVersion | undefined;
  step: number;
  onStepChange: Dispatch<SetStateAction<number>>;
  showCookLogForm: boolean;
  onShowCookLogForm: () => void;
  cookLogIsPending: boolean;
  onSkipCookLog: () => void;
  onSubmitCookLog: (input: CookLogInput) => void;
};

/**
 * The loaded cooking view: every data-dependent composition (the
 * version overlay, the step list, the scaled ingredients) and the
 * keyboard navigation live here, below the host's suspense
 * boundary, so the step and cook-log state in the content component
 * above survive the version read's arrival.
 */
const CookingModeView = ({
  recipe,
  versionRecipe,
  step,
  onStepChange,
  showCookLogForm,
  onShowCookLogForm,
  cookLogIsPending,
  onSkipCookLog,
  onSubmitCookLog,
}: CookingModeViewProps) => {
  const {i18n} = useLingui();
  const [searchParams] = useSearchParams();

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

  /* c8 ignore next -- displayRecipe is always set in this view (the recipe read has settled), so the ?? fallback cannot be reached */
  const steps = [...(displayRecipe?.instructions ?? [])].sort(
    (a, b) => a.stepNumber - b.stepNumber,
  );
  // Heading rows (#896) are never a stoppable step: the DS page's
  // stepIndex counts step rows only, so the host's bounds do too.
  const stepCount = steps.filter(step => step.kind !== 'heading').length;
  const servings = resolveRecipeServings(
    searchParams.get('servings'),
    /* c8 ignore next -- same guard as above: displayRecipe is always set in this view, so the ?? fallback cannot be reached */
    displayRecipe?.servings ?? 1,
  );
  /* c8 ignore next 3 -- same guard as above: displayRecipe is always set in this view, so the scale factor's fallback arm cannot be reached */
  const scaleFactor = displayRecipe
    ? scaleFactorFromServings(displayRecipe.servings, servings)
    : 1;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (showCookLogForm) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        onStepChange(s => Math.max(0, Math.min(s + 1, stepCount - 1)));
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        onStepChange(s => Math.max(s - 1, 0));
      }
      if (e.key === 'Escape') {
        onShowCookLogForm();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [stepCount, showCookLogForm, onStepChange, onShowCookLogForm]);

  return (
    <CookingModePage
      /* c8 ignore start -- displayRecipe is always set here: the recipe read has settled by the time this view renders (the host's fallback carries the loading state), so the empty-title arm cannot be reached */
      recipeTitle={displayRecipe ? displayRecipe.title : ''}
      /* c8 ignore stop */
      steps={buildCookingModeSteps(
        steps,
        /* c8 ignore next -- same guard as above: displayRecipe is always set in this view, so the ?? fallback cannot be reached */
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
        /* c8 ignore start -- displayRecipe is always set in this view, so the null arm of this ternary cannot be reached */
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
              isPending: cookLogIsPending,
              onSkip: onSkipCookLog,
              onSubmit: values => {
                onSubmitCookLog({
                  authorStarRating: values.rating,
                  notes: values.notes,
                });
              },
            }
          : null
      }
      onDone={onShowCookLogForm}
      onPrev={() => {
        onStepChange(s => Math.max(s - 1, 0));
      }}
      onNext={() => {
        onStepChange(s => Math.max(0, Math.min(s + 1, stepCount - 1)));
      }}
    />
  );
};

/**
 * The alternate-version read (#1229 tranche 3): the version query
 * depends on the loaded recipe (it runs only when the route's
 * version id differs from the recipe's own version), so it cannot
 * be a gated `useSuspenseQuery` in the content component — it is
 * restructured as this conditionally rendered child, rendered only
 * when a differing version id exists, under its own suspense +
 * error boundary for the section.
 */
const VersionRecipeContent = ({
  recipeId,
  versionId,
  children,
}: {
  recipeId: string;
  versionId: string;
  children: (versionRecipe: RecipeVersion) => ReactNode;
}) => {
  const {data: versionRecipe} = useSuspenseQuery({
    queryKey: queryKeys.version(recipeId, versionId),
    queryFn: () => eciperay.versions.get(recipeId, versionId),
  });

  return <>{children(versionRecipe)}</>;
};

type CookingModeContentProps = {
  recipeId: string;
};

/**
 * The cooking mode section (#1229 tranche 3): the recipe read,
 * converted to `useSuspenseQuery`. The old `enabled: recipeId`
 * gate is restructured, not swapped: the host renders this content
 * component only when the route carries a recipe id (a
 * conditionally rendered child), so the hook itself is ungated. A
 * failure throws to the section's QueryErrorBoundary in the host
 * instead of the old endless loading skeleton. The step state, the
 * cook-log form state, and its mutation stay in this component
 * (interactive state does not convert); the alternate-version read
 * it can trigger is a conditionally rendered child of its own (see
 * VersionRecipeContent).
 */
const CookingModeContent = ({recipeId}: CookingModeContentProps) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [showCookLogForm, setShowCookLogForm] = useState(false);

  const {data: recipe} = useSuspenseQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
  });

  /* c8 ignore next -- a loaded recipe always carries its version id, so the empty fallback cannot be reached */
  const versionId = searchParams.get('versionId') ?? recipe.versionId ?? '';

  const cookLogMutation = useMutation({
    mutationFn: (input: CookLogInput) =>
      eciperay.cookLogs.create(recipeId, versionId, input),
    onSuccess: async () => {
      await invalidateRecipeQueries(queryClient, recipeId, versionId);
      void navigate(-1);
    },
  });

  const viewProps: Omit<CookingModeViewProps, 'recipe' | 'versionRecipe'> = {
    step,
    onStepChange: setStep,
    showCookLogForm,
    onShowCookLogForm: () => {
      setShowCookLogForm(true);
    },
    cookLogIsPending: cookLogMutation.isPending,
    onSkipCookLog: () => {
      void navigate(-1);
    },
    onSubmitCookLog: input => {
      cookLogMutation.mutate(input);
    },
  };

  // The version read runs only for a version id that differs from
  // the recipe's own: no differing id, no child — the view renders
  // straight from the recipe.
  if (versionId.length > 0 && versionId !== recipe.versionId) {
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
            <Suspense fallback={<CookingModeLoadingView />}>
              <VersionRecipeContent
                recipeId={recipeId}
                versionId={versionId}
              >
                {versionRecipe => (
                  <CookingModeView
                    {...viewProps}
                    recipe={recipe}
                    versionRecipe={versionRecipe}
                  />
                )}
              </VersionRecipeContent>
            </Suspense>
          </QueryErrorBoundary>
        )}
      </QueryErrorResetBoundary>
    );
  }

  return (
    <CookingModeView
      {...viewProps}
      recipe={recipe}
      versionRecipe={undefined}
    />
  );
};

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
  const {recipeId = ''} = useParams();

  // No recipe id in the route: nothing can load, so the loading
  // skeleton stands (the old disabled query's state) and the
  // suspense content below is rendered only with a recipe id
  // (#1229 constraint: no gated suspense queries).
  if (recipeId.length === 0) {
    return <CookingModeLoadingView />;
  }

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
          <Suspense fallback={<CookingModeLoadingView />}>
            <CookingModeContent recipeId={recipeId} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
