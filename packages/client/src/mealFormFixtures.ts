import type {
  MealFormPageProps,
  MealFormPageRecipeOption,
} from './MealFormPage.js';

/** One direct-ingredient entry of the meal form, taken from
 * the props — the DS page's ingredient type is not a package
 * root export (see MealFormPage.tsx). */
type MealFormFixtureIngredient = NonNullable<
  MealFormPageProps['ingredients']
>[number];

/**
 * Story/test fixtures for the migrated MealFormPage (#1011),
 * copied from spudly/design-system `main`
 * (src/pages/shared/fixtures/mealFormFixture.ts): the option
 * sets are app data in production (the recipe and meal queries
 * are the app's); here they are written out literally in the
 * page's view-model shapes, mirroring the app forms' content.
 */
export const mealFormFixture: {
  title: string;
  notes: string;
  recipeOptions: MealFormPageRecipeOption[];
  searchText: string;
  selectedRecipes: MealFormPageRecipeOption[];
  servingsByRecipeId: Record<string, number>;
  servingsToEatByRecipeId: Record<string, number>;
  ingredients: MealFormFixtureIngredient[];
} = {
  title: 'Sunday Chicken Dinner',
  notes: 'The kids asked for the Tuscan chicken again.',
  // The story's simulated library (#383): the story filters
  // it by the search text to stand in for the host's
  // server-side search, and resolves selections from it.
  recipeOptions: [
    {id: 'tuscan-chicken', label: 'Creamy Tuscan Garlic Chicken', servings: 4},
    {id: 'stuffed-peppers', label: 'Classic Stuffed Peppers', servings: 6},
    {id: 'arroz-con-pollo', label: 'Arroz con Pollo', servings: 8},
    {id: 'fudgy-brownies', label: 'Fudgy Brownies', servings: 12},
  ],
  searchText: 'peppers',
  selectedRecipes: [
    {id: 'tuscan-chicken', label: 'Creamy Tuscan Garlic Chicken', servings: 4},
    {id: 'fudgy-brownies', label: 'Fudgy Brownies', servings: 12},
  ],
  servingsByRecipeId: {'tuscan-chicken': 6, 'fudgy-brownies': 12},
  // Servings to eat (#659): the Tuscan chicken's eat equals its
  // cook (6 = 6, the equal case) and the brownies' eat diverges
  // from their cook (4 to eat of 12 to cook, the divergent case).
  servingsToEatByRecipeId: {'tuscan-chicken': 6, 'fudgy-brownies': 4},
  // Direct ingredients (#440): entered on the meal itself, in
  // the form's free-text field shape. Servings to eat (#659):
  // the olive oil's eat is set ("6") and the Parmesan's eat is
  // blank ("") — the blank case the host interprets.
  ingredients: [
    {
      id: 'ing-olive-oil',
      name: 'Olive oil',
      quantity: '2',
      unit: 'tbsp',
      servings: '6',
      servingsToEat: '6',
    },
    {
      id: 'ing-parmesan',
      name: 'Parmesan',
      quantity: '1/2',
      unit: 'cup',
      servings: '6',
      servingsToEat: '',
    },
  ],
};
