/**
 * Story/test fixtures for the migrated RecipeDetailPage
 * (#1016), copied from spudly/design-system `main`
 * (src/pages/shared/fixtures/recipeDetailFixture.ts): the
 * Tuscan chicken's title, meta line, tags, ingredients, and
 * steps, as the DS stories compose them into the page's
 * section view-models.
 */
export const recipeDetailFixture = {
  title: 'Creamy Tuscan Garlic Chicken',
  meta: '30 min · 4 servings · Dinner',
  tags: ['Dinner', 'Chicken', 'One pan'],
  ingredients: [
    {label: 'Chicken breasts', metadata: '1 1/2 lb, sliced'},
    {label: 'Garlic cloves', metadata: '4, minced'},
    {label: 'Sun-dried tomatoes', metadata: '1/2 cup, drained'},
    {label: 'Heavy cream', metadata: '1 cup'},
    {label: 'Baby spinach', metadata: '2 cups'},
    {label: 'Parmesan cheese', metadata: '1/2 cup, grated'},
  ],
  steps: [
    'Season the chicken and sear in a large skillet until golden, about 5 minutes per side. Set aside.',
    'In the same skillet, cook the garlic and sun-dried tomatoes until fragrant, about 1 minute.',
    'Pour in the cream, simmer gently, and stir in the Parmesan until the sauce thickens.',
    'Wilt the spinach into the sauce, return the chicken, and simmer 5 minutes until cooked through.',
  ],
};
