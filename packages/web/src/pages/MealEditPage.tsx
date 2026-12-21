import {
  buildMealInputFromForm,
  errorMessage,
  mealIngredientsToForm,
  MealFormPage as MealFormPageView,
  queryKeys,
  recipeFormSearchQueryOptions,
  useDebouncedValue,
  type MealFormIngredient,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useEffect, useRef, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

type SelectedRecipe = {id: string; label: string; servings: number};

type Meal = Awaited<ReturnType<typeof eciperay.meals.get>>;

type MealEditFormProps = {
  mealId: string;
  isEdit: boolean;
  meal: Meal | undefined;
};

/**
 * The meal form itself: the form state, the hydration effect,
 * the recipe search, and the save mutation stay here (mutations,
 * forms, and interactive search have nothing to suspend on —
 * #1229 reads only). The search query keeps its `enabled` gate
 * on the debounced text: it is an interactive picker fetch, not
 * a page read. Its meal arrives from the caller's settled
 * suspense read in edit mode (undefined when creating), so the
 * view never renders in a loading state from this component.
 */
const MealEditForm = ({mealId, isEdit, meal}: MealEditFormProps) => {
  const {i18n} = useLingui();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  // The selected recipes' view-models, in selection order: under the
  // search autocomplete (#359) a selected recipe need not be in the
  // current search results, so the selection carries its own label and
  // servings instead of looking them up in a full-library option list.
  const [selectedRecipes, setSelectedRecipes] = useState<SelectedRecipe[]>([]);
  const [servingsByRecipeId, setServingsByRecipeId] = useState<
    Record<string, number>
  >({});
  // Servings-to-eat per recipe (#363), carried alongside the cook
  // values: @spudly/ui 11's MealFormPage renders its own eat stepper
  // (DS #659), so eat is edited directly through
  // onServingsToEatChange; it only defaults to cook when a recipe is
  // first selected.
  const [servingsToEatByRecipeId, setServingsToEatByRecipeId] = useState<
    Record<string, number>
  >({});
  // Direct ingredients entered on the meal itself (#362), as form rows:
  // quantity / unit / servings stay free-text until buildMealInputFromForm
  // parses them at save time.
  const [formIngredients, setFormIngredients] = useState<MealFormIngredient[]>(
    [],
  );
  const nextIngredientId = useRef(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const debouncedSearch = useDebouncedValue(searchText);

  const {
    data: searchResults = [],
    isFetching: isSearching,
    error: searchError,
  } = useQuery({
    ...recipeFormSearchQueryOptions(
      (params, signal) => eciperay.recipes.list(params, signal),
      debouncedSearch,
    ),
    enabled: debouncedSearch.trim().length > 0,
  });

  // Hydrate the form once per meal: a background refetch of the same
  // meal must not overwrite rows the user has already edited. The guard
  // is keyed by meal id, so navigating to a different meal hydrates
  // that meal's values afresh.
  const hydratedMealIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!meal || hydratedMealIdRef.current === meal.id) {
      return;
    }
    hydratedMealIdRef.current = meal.id;
    setTitle(meal.title);
    setNotes(meal.notes ?? '');
    setSelectedRecipes(
      meal.members.map(member => ({
        id: member.recipeId,
        label: member.title,
        servings: member.recipeServings,
      })),
    );
    setServingsByRecipeId(
      Object.fromEntries(
        meal.members.map(member => [member.recipeId, member.servingsToCook]),
      ),
    );
    setServingsToEatByRecipeId(
      Object.fromEntries(
        meal.members.map(member => [member.recipeId, member.servingsToEat]),
      ),
    );
    setFormIngredients(mealIngredientsToForm(meal.ingredients ?? []));
  }, [meal]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const input = buildMealInputFromForm({
        title,
        notes,
        selectedRecipeIds: selectedRecipes.map(recipe => recipe.id),
        servingsByRecipeId,
        servingsToEatByRecipeId,
        formIngredients,
      });
      if (isEdit && mealId) {
        return eciperay.meals.put(mealId, input);
      }
      return eciperay.meals.create(input);
    },
    onSuccess: saved => {
      void queryClient.invalidateQueries({queryKey: queryKeys.meals()});
      void queryClient.invalidateQueries({queryKey: queryKeys.meal(saved.id)});
      void navigate(`/meals/${saved.id}`);
    },
    onError: error => {
      setFormError(errorMessage(error));
    },
  });

  const handleSelectRecipe = (recipeId: string) => {
    const recipe = searchResults.find(item => item.id === recipeId);
    /* c8 ignore next 3 -- the DS Autocomplete only reports ids from the host's current searchResults and filters already-selected results out of its rows, so this defensive guard cannot fire through the form */
    if (!recipe || selectedRecipes.some(item => item.id === recipeId)) {
      return;
    }
    setSelectedRecipes(previous => [
      ...previous,
      {id: recipe.id, label: recipe.title, servings: recipe.servings},
    ]);
    setServingsByRecipeId(current => ({
      ...current,
      [recipeId]: current[recipeId] ?? recipe.servings,
    }));
    // Eat defaults to cook when an entry is added (#363).
    setServingsToEatByRecipeId(current => ({
      ...current,
      [recipeId]: current[recipeId] ?? recipe.servings,
    }));
  };

  const handleRemoveRecipe = (recipeId: string) => {
    setSelectedRecipes(previous =>
      previous.filter(recipe => recipe.id !== recipeId),
    );
  };

  return (
    <MealFormPageView
      loading={false}
      title={title}
        notes={notes}
        searchText={searchText}
        onSearchTextChange={setSearchText}
        searchResults={searchResults.map(recipe => ({
          id: recipe.id,
          label: recipe.title,
          servings: recipe.servings,
        }))}
        isSearching={isSearching || debouncedSearch !== searchText}
        selectedRecipes={selectedRecipes}
        servingsByRecipeId={servingsByRecipeId}
        servingsToEatByRecipeId={servingsToEatByRecipeId}
        onServingsToEatChange={(recipeId, servings) => {
          setServingsToEatByRecipeId(current => ({
            ...current,
            [recipeId]: Math.max(0, servings),
          }));
        }}
        ingredients={formIngredients}
        onAddIngredient={() => {
          nextIngredientId.current += 1;
          setFormIngredients(previous => [
            ...previous,
            {
              id: `new-ingredient-${nextIngredientId.current}`,
              name: '',
              quantity: '',
              unit: '',
              servings: '1',
              // Blank servings-to-eat defaults to servings-to-cook
              // at parse time (#363).
              servingsToEat: '',
            },
          ]);
        }}
        onRemoveIngredient={ingredientId => {
          setFormIngredients(previous =>
            previous.filter(ingredient => ingredient.id !== ingredientId),
          );
        }}
        onIngredientChange={(ingredientId, patch) => {
          setFormIngredients(previous =>
            previous.map(ingredient => {
              if (ingredient.id !== ingredientId) {
                return ingredient;
              }
              // The DS form (ui 11, DS #659) edits servings-to-eat
              // through its own field, so a cook edit no longer
              // rewrites eat; a blank eat still defaults to the cook
              // value at parse time (#363).
              return {...ingredient, ...patch};
            }),
          );
        }}
        isSaving={saveMutation.isPending}
        error={
          formError ??
          // A failed picker search must not read as "no matches":
          // surface it in the form's error slot instead (#359).
          (searchError
            ? i18n._({
                id: 'mealForm.loadRecipesError',
                message: 'Could not load recipes: {error}',
                values: {error: errorMessage(searchError)},
              })
            : null)
        }
        onTitleChange={setTitle}
        onNotesChange={setNotes}
        onSelectRecipe={handleSelectRecipe}
        onRemoveRecipe={handleRemoveRecipe}
        onServingsChange={(recipeId, servings) => {
          // The DS page's stepper is unbounded and 0 servings-to-cook
          // is allowed (#540: leftovers), so the clamp lives in the
          // host callback (the C8 host-validation precedent). Eat is
          // edited through its own stepper now (ui 11) and no longer
          // follows cook edits.
          setServingsByRecipeId(current => ({
            ...current,
            [recipeId]: Math.max(0, servings),
          }));
        }}
        onSubmit={() => {
          setFormError(null);
          saveMutation.mutate();
        }}
    />
  );
};

/* c8 ignore next -- the loading view renders only the DS page's loading skeleton, which never invokes these callbacks */
const noopFieldChange = () => undefined;

/**
 * The form's loading state: the DS page's loading skeleton,
 * rendered as the Suspense fallback while the meal read is in
 * flight, exactly as the old `mealLoading` gate presented it.
 */
const MealEditLoadingView = () => (
  <MealFormPageView
    loading
    title=""
    notes=""
    searchText=""
    searchResults={[]}
    selectedRecipes={[]}
    servingsByRecipeId={{}}
    ingredients={[]}
    isSaving={false}
    error={null}
    onTitleChange={noopFieldChange}
    onNotesChange={noopFieldChange}
    onSearchTextChange={noopFieldChange}
    onSelectRecipe={noopFieldChange}
    onRemoveRecipe={noopFieldChange}
    onServingsChange={noopFieldChange}
    onAddIngredient={noopFieldChange}
    onRemoveIngredient={noopFieldChange}
    onIngredientChange={noopFieldChange}
    onSubmit={noopFieldChange}
  />
);

type MealEditEditContentProps = {
  mealId: string;
};

/**
 * The edit variant's data section (#1229 tranche 11): the meal
 * read, converted to `useSuspenseQuery`. The old
 * `enabled: isEdit` gate is restructured, not swapped: the host
 * renders this content component only on the edit route (a
 * conditionally rendered child), so the hook itself is ungated.
 * A failure throws to the section's QueryErrorBoundary in the
 * host instead of the old empty form rendering over a failed
 * load — a failed initial load must not leave an empty, saveable
 * form, because the save is a full replace that would wipe the
 * meal's stored recipes and ingredients. A failed background
 * refetch does not throw (the suspense hook throws only when
 * the query has no data), so the form and its edits stay, as
 * before.
 */
const MealEditEditContent = ({mealId}: MealEditEditContentProps) => {
  const {data: meal} = useSuspenseQuery({
    queryKey: queryKeys.meal(mealId),
    queryFn: () => eciperay.meals.get(mealId),
  });

  return <MealEditForm mealId={mealId} isEdit meal={meal} />;
};

// The meals routes answer a missing meal with 404 and
// `{error: 'Meal not found'}`, which the API client throws as
// that message (a body without an `error` field falls back to
// `API error <status>:`); either shape reads as not found.
const isMealNotFoundError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message === 'Meal not found' ||
    error.message.startsWith('API error 404'));

export const MealEditPage = () => {
  const {mealId = ''} = useParams();
  const isEdit = mealId.length > 0;
  const queryClient = useQueryClient();

  // Create mode has no page read at all (the recipe search is an
  // interactive picker fetch, kept gated in the form), so the
  // form renders directly, with no boundary to suspend under.
  if (!isEdit) {
    return <MealEditForm mealId="" isEdit={false} meal={undefined} />;
  }

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => {
            // The boundary's fallback receives only the retry,
            // so the not-found distinction is read off the
            // failed meal query's cached error (the host owns
            // the query key): a 404 is an answer — the meal does
            // not exist — while any other failure is transient
            // and offers the retry.
            const error = queryClient.getQueryState(
              queryKeys.meal(mealId),
            )?.error;
            if (isMealNotFoundError(error)) {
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
          <Suspense fallback={<MealEditLoadingView />}>
            <MealEditEditContent mealId={mealId} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
