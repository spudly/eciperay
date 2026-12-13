import type {MealCookingModePageStep} from './MealCookingModePage.js';

/**
 * Story fixtures for the migrated MealCookingModePage (#1009),
 * copied from spudly/design-system `main`
 * (src/pages/shared/fixtures/mealCookingFixture.ts): the meal's
 * steps are view-models in the shape the host supplies — the
 * combined cook-plan steps in order, each step's number
 * restarting within its own recipe (the fixture's last step is
 * the second recipe's step 1), with the meal title the page
 * renders as the cooking session's heading.
 */
export const mealCookingFixture: {
  mealTitle: string;
  steps: MealCookingModePageStep[];
} = {
  mealTitle: 'Sunday Chicken Dinner',
  steps: [
    {
      stepNumber: 1,
      recipeTitle: 'Creamy Tuscan Garlic Chicken',
      body: 'Season the chicken with salt, pepper, and Italian seasoning.',
    },
    {
      stepNumber: 2,
      recipeTitle: 'Creamy Tuscan Garlic Chicken',
      body: 'Sear in a hot pan until golden, about 5 minutes per side. Set aside.',
    },
    {
      stepNumber: 3,
      recipeTitle: 'Creamy Tuscan Garlic Chicken',
      body: 'Add garlic, sun-dried tomatoes, cream, and spinach. Simmer until the spinach wilts, then return the chicken to the pan.',
    },
    {
      stepNumber: 1,
      recipeTitle: 'Fudgy Brownies',
      body: 'Whisk the cocoa, sugar, and melted butter until glossy.',
    },
  ],
};

/**
 * Per-step ingredients (#919): the first step carries its own
 * scaled-ingredients panel and the second carries none, so the
 * panel renders for the first step only — copied from the DS
 * stories' WithStepIngredients steps.
 */
export const mealCookingStepIngredientsFixture: MealCookingModePageStep[] = [
  {
    stepNumber: 1,
    recipeTitle: 'Creamy Tuscan Garlic Chicken',
    body: 'Sear the chicken in a hot pan with a little olive oil until deeply golden.',
    ingredients: {
      heading: 'For this step',
      lines: ['4 chicken breasts', '1 tbsp olive oil'],
    },
  },
  {
    stepNumber: 2,
    recipeTitle: 'Creamy Tuscan Garlic Chicken',
    body: 'Add the garlic and sun-dried tomatoes and cook until fragrant.',
  },
];
