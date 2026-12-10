import type {
  CookingModePageCookLogForm,
  CookingModePageIngredients,
  CookingModePageStep,
} from './CookingModePage.js';

/**
 * Story fixtures for the migrated CookingModePage (#997), copied
 * from spudly/design-system `main`
 * (src/pages/eciperay/CookingModePage.stories.tsx): the skillet
 * chicken recipe's steps are view-models in the shape the host
 * supplies (step rows in cooking order, the scaled-ingredients
 * panel pre-composed as heading + lines), and the cook-log form
 * fixture carries the submit / skip intents as data with no-op
 * handlers, as a story supplies them.
 */
export const cookingModeStepsFixture: CookingModePageStep[] = [
  {
    stepNumber: 1,
    body: 'Heat the oil in a large skillet over medium heat.',
  },
  {
    stepNumber: 2,
    body: 'Add the chicken and cook until browned on all sides, about 8 minutes.',
  },
  {
    stepNumber: 3,
    body: 'Stir in the sauce and simmer until thickened.',
  },
];

export const cookingModeIngredientsFixture: CookingModePageIngredients = {
  heading: 'Ingredients · 4 servings (scaled ×2)',
  lines: [
    '2 lb chicken thighs',
    '2 tbsp olive oil',
    '1 cup tomato sauce',
    '1 tsp smoked paprika',
  ],
};

/**
 * Per-step ingredients (#919): each step carries its own panel
 * and no page-level panel is passed — step 1 carries the host's
 * "mise en place" group, step 2 only its own ingredients, and
 * step 3 an explicit null, which hides the panel for that step.
 */
export const cookingModePerStepIngredientsFixture: CookingModePageStep[] = [
  {
    stepNumber: 1,
    body: 'Heat the oil in a large skillet over medium heat.',
    ingredients: {
      heading: 'Mise en place',
      lines: ['2 tbsp olive oil', '1 tsp smoked paprika'],
    },
  },
  {
    stepNumber: 2,
    body: 'Add the chicken and cook until browned on all sides, about 8 minutes.',
    ingredients: {
      heading: 'For this step',
      lines: ['2 lb chicken thighs'],
    },
  },
  {
    stepNumber: 3,
    body: 'Stir in the sauce and simmer until thickened.',
    ingredients: null,
  },
];

/**
 * Sectioned steps (#1081): heading rows sit between step runs
 * in the raw list — they are never a stoppable step, step
 * progress counts step rows only, the current section's heading
 * banners every step of the section, and a step's title renders
 * above its body.
 */
export const cookingModeSectionedStepsFixture: CookingModePageStep[] = [
  {stepNumber: 1, kind: 'heading', body: 'For the crust'},
  {
    stepNumber: 2,
    title: 'Mix the dough',
    body: 'Whisk the flour and salt, then cut in the butter.',
  },
  {stepNumber: 3, kind: 'heading', body: 'For the sauce'},
  {
    stepNumber: 4,
    title: 'Simmer the sauce',
    body: 'Stir in the sauce and simmer until thickened.',
  },
  {stepNumber: 5, title: 'Serve', body: 'Serve warm.'},
];

export const cookingModeCookLogFormFixture: CookingModePageCookLogForm = {
  onSubmit: () => {
    /* noop */
  },
  onSkip: () => {
    /* noop */
  },
  isPending: false,
};
