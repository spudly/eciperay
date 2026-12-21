import {
  errorMessage,
  MealPlanFormPage as MealPlanFormPageView,
  queryKeys,
  recipeFormSearchQueryOptions,
  useDebouncedValue,
  useMealPlanEditForm,
} from '@eciperay/client';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

type MealPlan = Awaited<ReturnType<typeof eciperay.mealPlans.get>>;
type Meal = Awaited<ReturnType<typeof eciperay.meals.list>>[number];

/* c8 ignore next -- the loading view renders only the DS page's loading skeleton, which never invokes these callbacks */
const noopFieldChange = () => undefined;

/**
 * The form's loading state: the DS page's loading skeleton,
 * rendered as the Suspense fallback while a read is in flight,
 * exactly as the old `isEdit && planLoading` gate presented it.
 */
const MealPlanEditLoadingView = () => (
  <MealPlanFormPageView
    loading
    title=""
    notes=""
    startsOn=""
    endsOn=""
    isSaving={false}
    error={null}
    onTitleChange={noopFieldChange}
    onNotesChange={noopFieldChange}
    onStartsOnChange={noopFieldChange}
    onEndsOnChange={noopFieldChange}
    onSubmit={noopFieldChange}
  />
);

type MealPlanEditFormProps = {
  planId: string;
  isEdit: boolean;
  plan: MealPlan | undefined;
  meals: Meal[];
};

/**
 * The meal plan form itself: the form hook, the save mutation,
 * and the recipe search stay here (mutations, forms, and
 * interactive search have nothing to suspend on — #1229 reads
 * only). The search query keeps its `enabled` gate on the
 * debounced text: it is an interactive picker fetch, not a page
 * read, and the details-only form's search text never changes,
 * so it stays disabled in practice. Its data arrives from the
 * caller's settled suspense reads, so the view never renders in
 * a loading state from this component.
 */
const MealPlanEditForm = ({
  planId,
  isEdit,
  plan,
  meals,
}: MealPlanEditFormProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const [searchText] = useState('');
  const debouncedSearch = useDebouncedValue(searchText);

  // Server-side recipe search for the picker (#359): the meals half of
  // the entry list is matched against the same text in the form hook
  // (the meals endpoint has no search), and the selected entries are
  // tracked separately in the hook, so no full recipe library is loaded.
  const {data: searchedRecipes = []} = useQuery({
    ...recipeFormSearchQueryOptions(
      /* c8 ignore next -- the details-only form's searchText state has no setter, so the search query is permanently disabled and this fetcher never runs */
      (params, signal) => eciperay.recipes.list(params, signal),
      debouncedSearch,
    ),
    enabled: debouncedSearch.trim().length > 0,
  });

  const form = useMealPlanEditForm({
    plan,
    meals,
    recipes: searchedRecipes.map(recipe => ({
      id: recipe.id,
      title: recipe.title,
      servings: recipe.servings,
    })),
    searchText: debouncedSearch,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const input = form.buildInput();
      if (isEdit && planId) {
        return eciperay.mealPlans.put(planId, input);
      }
      return eciperay.mealPlans.create(input);
    },
    onSuccess: async saved => {
      // Write the saved detail into its cache entry before navigating:
      // the detail page renders from this entry, and fire-and-forget
      // invalidation racing the navigation left it showing the pre-edit
      // plan until a reload (#259). The PUT response is the full detail.
      queryClient.setQueryData(queryKeys.mealPlan(saved.id), saved);
      await queryClient.invalidateQueries({queryKey: queryKeys.mealPlans()});
      void navigate(`/meal-plans/${saved.id}`);
    },
    onError: error => {
      setFormError(errorMessage(error));
    },
  });

  /* Details-only form (#646, tranche 1): title, notes, and
     dates. Entries are added and edited on the plan's view
          page now — the form hook's state still carries the
          plan's existing entries into buildInput, so saving
          details preserves them; creating a plan saves it empty
          and lands on the view page to fill it. */
  return (
    <MealPlanFormPageView
        loading={false}
        title={form.title}
        notes={form.notes}
        startsOn={form.startsOn}
        endsOn={form.endsOn}
        isSaving={saveMutation.isPending}
        error={formError}
        onTitleChange={form.setTitle}
        onNotesChange={form.setNotes}
        onStartsOnChange={form.setStartsOn}
        onEndsOnChange={form.setEndsOn}
        onSubmit={() => {
          setFormError(null);
          saveMutation.mutate();
        }}
    />
  );
};

type MealPlanEditEditContentProps = {
  planId: string;
};

/**
 * The edit variant's data section (#1229 tranche 10): the plan
 * and meals reads, converted to `useSuspenseQuery`. The old
 * `enabled: isEdit` gate on the plan read is restructured, not
 * swapped: the host renders this content component only on the
 * edit route (a conditionally rendered child), so both hooks are
 * ungated. The meal-plans edit SSR loader prefetches the exact
 * same keys, so a server-rendered arrival settles from the
 * dehydrated cache without suspending. A failure throws to the
 * section's QueryErrorBoundary in the host instead of the old
 * form rendering empty over a failed plan load.
 */
const MealPlanEditEditContent = ({planId}: MealPlanEditEditContentProps) => {
  const {data: plan} = useSuspenseQuery({
    queryKey: queryKeys.mealPlan(planId),
    queryFn: () => eciperay.mealPlans.get(planId),
  });

  const {data: meals} = useSuspenseQuery({
    queryKey: queryKeys.meals(),
    queryFn: () => eciperay.meals.list(),
  });

  return (
    <MealPlanEditForm planId={planId} isEdit plan={plan} meals={meals} />
  );
};

/**
 * The create variant's data section (#1229 tranche 10): creating
 * a plan has no plan read at all, so only the meals read
 * converts — the same ungated `useSuspenseQuery` as the edit
 * variant, under the host's boundary for the section.
 */
const MealPlanEditCreateContent = () => {
  const {data: meals} = useSuspenseQuery({
    queryKey: queryKeys.meals(),
    queryFn: () => eciperay.meals.list(),
  });

  return (
    <MealPlanEditForm planId="" isEdit={false} plan={undefined} meals={meals} />
  );
};

// The meal-plans route answers a missing plan with 404 and
// `{error: 'Meal plan not found'}`, which the API client throws as that
// message (a body without an `error` field falls back to
// `API error <status>:`); either shape reads as not found.
const isMealPlanNotFoundError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message === 'Meal plan not found' ||
    error.message.startsWith('API error 404'));

export const MealPlanEditPage = () => {
  const {planId = ''} = useParams();
  const isEdit = planId.length > 0;
  const queryClient = useQueryClient();

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => {
            // The boundary's fallback receives only the retry,
            // so the not-found distinction is read off the
            // failed plan query's cached error (the host owns
            // the query key): a 404 is an answer — the plan does
            // not exist — while any other failure is transient
            // and offers the retry.
            const error = isEdit
              ? queryClient.getQueryState(queryKeys.mealPlan(planId))?.error
              : null;
            if (isMealPlanNotFoundError(error)) {
              return <RouteErrorView isNotFound />;
            }
            return (
              <RouteErrorView
                isNotFound={false}
                action={{label: 'Try again', onPress: retry}}
              />
            );
          }}
        >
          <Suspense fallback={<MealPlanEditLoadingView />}>
            {isEdit ? (
              <MealPlanEditEditContent planId={planId} />
            ) : (
              <MealPlanEditCreateContent />
            )}
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
