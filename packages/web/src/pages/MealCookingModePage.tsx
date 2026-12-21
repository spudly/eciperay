import {
  MealCookingModePage as MealCookingModePageView,
  queryKeys,
} from '@eciperay/client';
import {
  QueryErrorResetBoundary,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState, type Dispatch, type SetStateAction} from 'react';
import {useNavigate, useParams} from 'react-router-dom';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {eciperay} from '../lib/api.js';

type Meal = Awaited<ReturnType<typeof eciperay.meals.get>>;

// The meals routes answer a missing meal with 404 and
// `{error: 'Meal not found'}`, which the API client throws as that
// message (a body without an `error` field falls back to
// `API error <status>:`); either shape reads as not found. The
// cook-plan route returns the same 404 for a missing meal.
const isNotFoundShape = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message === 'Meal not found' ||
    error.message.startsWith('API error 404'));

type MealCookingModeContentProps = {
  mealId: string;
  stepIndex: number;
  onStepIndexChange: Dispatch<SetStateAction<number>>;
};

/**
 * The meal cooking mode section (#1229 tranche 12): the meal and
 * cook-plan reads, converted to `useSuspenseQuery`. The old
 * `enabled: mealId.length > 0` gates are restructured, not swapped:
 * the host renders this content component only when the route
 * carries a meal id (a conditionally rendered child), so both
 * hooks are ungated. A failure on either initial load throws to
 * the section's QueryErrorBoundary in the host instead of the old
 * error-state branch — the boundary's fallback reads the meal
 * query's cached data and error so the error view still carries
 * the meal title when that read succeeded and Done still routes
 * exactly as before. A failed background refetch does not throw
 * (the suspense hooks throw only with no data), so the cooking
 * controls stay over a complete cached meal + plan, as before —
 * a background 404 included.
 */
const MealCookingModeContent = ({
  mealId,
  stepIndex,
  onStepIndexChange,
}: MealCookingModeContentProps) => {
  const navigate = useNavigate();

  const {data: meal} = useSuspenseQuery({
    queryKey: queryKeys.meal(mealId),
    queryFn: () => eciperay.meals.get(mealId),
  });

  const {data: plan} = useSuspenseQuery({
    queryKey: queryKeys.mealCookPlan(mealId),
    queryFn: () => eciperay.meals.cookPlan(mealId),
  });

  const onDone = () => {
    void navigate(`/meals/${mealId}`);
  };

  return (
    <MealCookingModePageView
      steps={plan.steps}
      mealTitle={meal.title}
      stepIndex={stepIndex}
      onPrev={() => {
        onStepIndexChange(current => Math.max(0, current - 1));
      }}
      onNext={() => {
        onStepIndexChange(current =>
          Math.min(plan.steps.length - 1, current + 1),
        );
      }}
      onDone={onDone}
    />
  );
};

export const MealCookingModePage = () => {
  const {mealId = ''} = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // The step state lives in the host, above the suspense boundary,
  // exactly where it lived before the conversion: an error or a
  // remount of the content section must not reset the cook's place.
  const [stepIndex, setStepIndex] = useState(0);

  // No meal id in the route: nothing can load, so render nothing
  // (the old disabled queries' endless pending state, which the
  // loading gate below turned into a null render) — and the
  // suspense content is rendered only with a meal id (#1229
  // constraint: no gated suspense queries).
  if (mealId.length === 0) {
    return null;
  }

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={() => {
            // The boundary's fallback receives only the retry, so
            // the error view's inputs are read off the queries'
            // cached state (the host owns both query keys): the
            // meal title when the meal read succeeded, and the
            // Done destination from the meal read's outcome.
            const meal = queryClient.getQueryData<Meal>(
              queryKeys.meal(mealId),
            );
            const mealError = queryClient.getQueryState(
              queryKeys.meal(mealId),
            )?.error;
            const isMealNotFound = isNotFoundShape(mealError);

            // When there is no meal to return to, the meal detail
            // is not a safe destination: MealDetailPage gates on
            // `!meal` forever and renders no navigation action, so
            // a meal its own query reports missing — or any
            // initial meal-load failure, which leaves no meal data
            // at all — sends Done to the meals hub instead. A
            // cook-plan-only failure with the meal loaded keeps
            // the meal-detail destination.
            const onErrorDone = () => {
              void navigate(
                !meal || isMealNotFound ? '/meals' : `/meals/${mealId}`,
              );
            };

            // A failed meal or cook-plan load must not hang on the
            // loading gate forever (#338): the DS page's error
            // state renders as soon as either query fails, carrying
            // the meal title when that query succeeded.
            return (
              <MealCookingModePageView
                state="error"
                {...(meal ? {mealTitle: meal.title} : {})}
                onDone={onErrorDone}
              />
            );
          }}
        >
          {/* #667: MealCookingModePage carries no loading state
              (ready/error only), so while the meal or plan is
              still loading there is no DS skeleton to render —
              render nothing (the error state above still
              pre-empts a failed load). */}
          <Suspense fallback={null}>
            <MealCookingModeContent
              mealId={mealId}
              stepIndex={stepIndex}
              onStepIndexChange={setStepIndex}
            />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
