/* eslint-disable max-lines, max-lines-per-function/max-lines-per-function -- single component's story catalog is one cohesive demo unit with its form-state harness inlined (as in the DS original, #902 T4); splitting it across files would scatter the stories reviewers browse together */
import type {Meta, StoryObj} from '@storybook/react-vite';
import {useRef, useState, type FC} from 'react';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {mealFormFixture} from './mealFormFixtures.js';
import {
  MealFormPage,
  type MealFormPageProps,
  type MealFormPageRecipeOption,
} from './MealFormPage.js';

/**
 * Stories for the migrated MealFormPage (#1011, DS #1137), adapted from
 * spudly/design-system `main` (src/pages/eciperay/MealFormPage.stories.tsx)
 * beside the page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1034).
 * All 5 DS stories are carried over (Default, NoSelection, Loading,
 * WithDirectIngredients, SaveError).
 */
/**
 * Adaptations: the DS theme global is dropped (host stories carry no theme
 * global); the footer fixture is the host's existing copy in feedbackFixtures
 * (#1000); and the DS story utilities (mealFormStory's formStoryOf /
 * useServingsByRecipe) are inlined here as local state, as the app screen holds
 * the form state.
 */
/**
 * The recipe picker is a search autocomplete (#383): the story stands in for
 * the host's server-side search by filtering the fixture's recipe library by
 * the search text (the Default story opens mid-search, with the stuffed peppers
 * result ready to add over the two selected recipes).
 */
const meta: Meta<typeof MealFormPage> = {
  title: 'Pages/MealFormPage',
  component: MealFormPage,
};

export default meta;
type Story = StoryObj<typeof MealFormPage>;

type FormIngredient = NonNullable<MealFormPageProps['ingredients']>[number];
type FormIngredientPatch = Partial<Omit<FormIngredient, 'id'>>;

// A story's props are the form's INITIAL state, not a fixed
// overlay: the stateful values (title, notes, search,
// selection, servings) seed the hook's state, and the
// returned props are driven by that state plus the derived
// search — so a story that starts with no selection can
// still accept a search and add its first recipe. Only the
// stateless props (error, isSearching, isSaving, a caller's
// onSubmit) ride in `restOverrides`, spread first so the
// state-driven fields below always win.
function splitFormOverrides(overrides?: Partial<MealFormPageProps>) {
  const {
    title,
    notes,
    searchText,
    selectedRecipes,
    servingsByRecipeId,
    servingsToEatByRecipeId,
    ingredients,
    ...restOverrides
  } = overrides ?? {};
  const initial = {
    title,
    notes,
    searchText,
    selectedRecipes,
    servingsByRecipeId,
    servingsToEatByRecipeId,
    ingredients,
  };
  return {initial, restOverrides};
}

type FormInitial = ReturnType<typeof splitFormOverrides>['initial'];

function useFormState(initial: FormInitial) {
  const fixture = mealFormFixture;
  const [title, setTitle] = useState(initial.title ?? fixture.title);
  const [notes, setNotes] = useState(initial.notes ?? fixture.notes);
  const [searchText, setSearchText] = useState(
    initial.searchText ?? fixture.searchText,
  );
  const [selectedRecipes, setSelectedRecipes] = useState<
    MealFormPageRecipeOption[]
  >(initial.selectedRecipes ?? fixture.selectedRecipes);
  const [servingsByRecipeId, setServingsByRecipeId] = useState(
    initial.servingsByRecipeId ?? fixture.servingsByRecipeId,
  );
  const [servingsToEatByRecipeId, setServingsToEatByRecipeId] = useState(
    initial.servingsToEatByRecipeId ?? fixture.servingsToEatByRecipeId,
  );
  const [ingredients, setIngredients] = useState<FormIngredient[]>(
    initial.ingredients ?? [],
  );
  // Added-entry ids come from a monotonic counter, never from
  // the list length: a length-derived id is reused after a
  // removal, and two entries would share a key and an id.
  const nextIngredientId = useRef((initial.ingredients ?? []).length + 1);
  return {
    title,
    setTitle,
    notes,
    setNotes,
    searchText,
    setSearchText,
    selectedRecipes,
    setSelectedRecipes,
    servingsByRecipeId,
    setServingsByRecipeId,
    servingsToEatByRecipeId,
    setServingsToEatByRecipeId,
    ingredients,
    setIngredients,
    nextIngredientId,
  };
}


function buildSearchResults(searchText: string) {
  const query = searchText.trim().toLowerCase();
  return query
    ? mealFormFixture.recipeOptions.filter(recipe =>
        recipe.label.toLowerCase().includes(query),
      )
    : [];
}

function useFormProps(
  overrides?: Partial<MealFormPageProps>,
): MealFormPageProps {
  const {initial, restOverrides} = splitFormOverrides(overrides);
  const state = useFormState(initial);
  // Direct ingredients (#440): the section renders only for
  // stories that opt in by passing initial ingredients — the
  // harness wires the callbacks only then, mirroring a host
  // that has adopted the section.
  const ingredientProps: Partial<MealFormPageProps> = initial.ingredients
    ? {
        ingredients: state.ingredients,
        onAddIngredient: () => {
          state.setIngredients(current => [
            ...current,
            {
              id: `ing-new-${state.nextIngredientId.current++}`,
              name: '',
              quantity: '',
              unit: '',
              servings: '',
              servingsToEat: '',
            },
          ]);
        },
        onRemoveIngredient: (ingredientId: string) => {
          state.setIngredients(current =>
            current.filter(entry => entry.id !== ingredientId),
          );
        },
        onIngredientChange: (
          ingredientId: string,
          patch: FormIngredientPatch,
        ) => {
          state.setIngredients(current =>
            current.map(entry =>
              entry.id === ingredientId ? {...entry, ...patch} : entry,
            ),
          );
        },
      }
    : {};
  return {
    ...restOverrides,
    title: state.title,
    onTitleChange: state.setTitle,
    notes: state.notes,
    onNotesChange: state.setNotes,
    searchText: state.searchText,
    onSearchTextChange: state.setSearchText,
    searchResults: buildSearchResults(state.searchText),
    selectedRecipes: state.selectedRecipes,
    servingsByRecipeId: state.servingsByRecipeId,
    servingsToEatByRecipeId: state.servingsToEatByRecipeId,
    onSelectRecipe: (recipeId: string) => {
      const recipe = mealFormFixture.recipeOptions.find(
        option => option.id === recipeId,
      );
      if (recipe) {
        state.setSelectedRecipes(current =>
          current.some(option => option.id === recipeId)
            ? current
            : [...current, recipe],
        );
      }
    },
    onRemoveRecipe: (recipeId: string) => {
      state.setSelectedRecipes(current =>
        current.filter(option => option.id !== recipeId),
      );
    },
    onServingsChange: (recipeId: string, servings: number) => {
      state.setServingsByRecipeId(current => ({
        ...current,
        [recipeId]: servings,
      }));
    },
    onServingsToEatChange: (recipeId: string, servings: number) => {
      state.setServingsToEatByRecipeId(current => ({
        ...current,
        [recipeId]: servings,
      }));
    },
    ...ingredientProps,
    onSubmit:
      restOverrides.onSubmit ??
      (() => {
        /* noop */
      }),
  };
}

type FormProps = Partial<MealFormPageProps>;

const Form: FC<FormProps> = props => {
  const formProps = useFormProps(props);
  return <MealFormPage footer={eciperayFooterFixture} {...formProps} />;
};

function formStory(props: Partial<MealFormPageProps> = {}): Story {
  return {
    render: () => <Form {...props} />,
  };
}

export const Default: Story = formStory();

export const NoSelection: Story = formStory({
  selectedRecipes: [],
  servingsByRecipeId: {},
  servingsToEatByRecipeId: {},
  searchText: '',
  searchResults: [],
});

/** The loading state (#874): the form's at-rest shape as
 * bones — heading, the title field's stack, the notes box,
 * the recipe picker's box, and the submit button's box —
 * while the meal the form edits is still resolving. */
export const Loading: Story = formStory({loading: true});

export const WithDirectIngredients: Story = formStory({
  selectedRecipes: [],
  servingsByRecipeId: {},
  servingsToEatByRecipeId: {},
  searchText: '',
  searchResults: [],
  ingredients: mealFormFixture.ingredients,
});

export const SaveError: Story = formStory({
  error: 'Could not save the meal. Try again.',
});
