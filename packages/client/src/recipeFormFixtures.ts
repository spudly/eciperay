/**
 * Recipe form fixtures (#1017, DS #1137), copied from
 * spudly/design-system `main`
 * (src/pages/shared/fixtures/recipeFormFixture.ts) beside
 * the migrated RecipeFormPage: the option sets are app data
 * in production (the tags query is the app's); here they are
 * written out literally, mirroring the app form's content
 * for the same recipe as recipeDetailFixture.
 */
export const recipeFormFixture = {
  title: 'Creamy Tuscan Garlic Chicken',
  description:
    'A one-pan weeknight chicken in a garlic cream sauce with sun-dried tomatoes and spinach.',
  servings: '4',
  prepTimeMin: '15',
  cookTimeMin: '25',
  // No scheme: the value is inert field text here.
  sourceUrl: 'example.com/recipes/tuscan-garlic-chicken',
  tagOptions: [
    {value: 'dinner', label: 'Dinner'},
    {value: 'chicken', label: 'Chicken'},
    {value: 'one-pan', label: 'One pan'},
    {value: 'weeknight', label: 'Weeknight'},
  ],
  tagIds: ['dinner', 'chicken', 'one-pan'],
};

/** The tips editor's story rows, copied from the DS list
 * story scaffolding (src/views/eciperay/recipeListStory.tsx). */
export const recipeTipStoryRows = [
  {key: 'rest', text: 'Let the chicken rest 5 minutes before slicing.'},
  {key: 'cream', text: 'Warm the cream before adding it so the sauce stays silky.'},
  {key: 'plates', text: 'Warm the plates before serving.'},
];
