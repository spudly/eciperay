import type {
  MealDetailPageMember,
  MealDetailPageProps,
} from './MealDetailPage.js';

/**
 * Story/test fixtures for the migrated MealDetailPage (#1010),
 * copied from spudly/design-system `main`
 * (src/pages/shared/fixtures/mealDetailFixture.ts): member
 * subtitles are pre-composed strings, as the app host composes
 * them (servings line plus the nutrition summary). The third
 * member carries the unavailable state (access lost).
 */
export const mealDetailFixture: {
  title: string;
  notes: string;
  nutritionLabel: string;
  members: MealDetailPageMember[];
  ingredients: NonNullable<MealDetailPageProps['ingredients']>;
} = {
  title: 'Sunday Chicken Dinner',
  notes: 'The kids asked for the Tuscan chicken again.',
  nutritionLabel: '1,240 cal · 82g protein',
  members: [
    {
      recipeId: 'tuscan-chicken',
      href: '/recipes/tuscan-chicken',
      title: 'Creamy Tuscan Garlic Chicken',
      subtitle: '6 servings · 640 cal · 42g protein · satiety 74',
    },
    {
      recipeId: 'fudgy-brownies',
      href: '/recipes/fudgy-brownies',
      title: 'Fudgy Brownies',
      subtitle: '12 servings · 310 cal · 4g protein · satiety 38',
    },
    {
      recipeId: 'arroz-con-pollo',
      href: '/recipes/arroz-con-pollo',
      title: 'Arroz con Pollo',
      subtitle: '8 servings',
      isUnavailable: true,
    },
  ],
  // Direct ingredients (#440): no destination page, so their
  // rows are plain rows carrying a pre-composed subtitle.
  ingredients: [
    {id: 'ing-olive-oil', name: 'Olive oil', subtitle: '2 tbsp · 240 cal'},
    {
      id: 'ing-parmesan',
      name: 'Parmesan',
      subtitle: '1/2 cup · 210 cal · 19g protein',
    },
  ],
};
