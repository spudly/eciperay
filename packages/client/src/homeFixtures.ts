import type {HomePageProps} from './HomePage.js';

/**
 * Story/test fixtures for the migrated HomePage (#1001),
 * copied from spudly/design-system `main`
 * (src/pages/shared/fixtures/homeFixture.ts): the page's copy
 * crosses as props (the strings are the app's content
 * constants), and the rows are the shared recipe-row
 * view-models the host supplies as item data. Hrefs are
 * root-relative story destinations.
 */
export const homeFixture: Pick<
  HomePageProps,
  | 'title'
  | 'subtitle'
  | 'browseLabel'
  | 'addLabel'
  | 'sharedWithMeLabel'
  | 'recipesTitle'
  | 'emptyMessage'
  | 'recipes'
> = {
  title: 'Eciperay',
  subtitle: 'Your recipes, organized and ready to cook.',
  browseLabel: 'Browse recipes',
  addLabel: 'Add a recipe',
  sharedWithMeLabel: 'Shared with me',
  recipesTitle: 'Recently viewed',
  emptyMessage: 'No recipes yet. Add your first recipe to get started.',
  recipes: [
    {
      id: 'tuscan-chicken',
      href: '/recipes/tuscan-chicken',
      title: 'Tuscan Chicken',
      subtitle: '4 servings · 45 min',
      rating: 4,
    },
    {
      id: 'fudgy-brownies',
      href: '/recipes/fudgy-brownies',
      title: 'Fudgy Brownies',
      subtitle: '12 servings · 35 min',
    },
  ],
};
