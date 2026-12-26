import {
  deriveShellSurface,
  shellTabs,
  type ShellTabState,
} from './navShell';

// The shared native nav model (#1057): sections cross to the DS
// shell as data (id + DS-owned type + label — never an icon or a
// tint), conditional sections are present/absent in the array, and
// the shell presentation (standard / drill / immersive) derives
// from the tab navigation state.
describe('shellTabs', () => {
  it('lists the sections in display order with their DS types', () => {
    expect(shellTabs(false)).toEqual([
      {id: 'Home', type: 'home', label: 'Home'},
      {id: 'Recipes', type: 'recipes', label: 'Recipes'},
      {id: 'Meals', type: 'meals', label: 'Meals'},
      {id: 'Add', type: 'add', label: 'Add'},
      {id: 'Profile', type: 'profile', label: 'Profile'},
    ]);
  });

  it('passes a tab badge through as data when one is supplied (#1310)', () => {
    expect(shellTabs(false, {Recipes: '3', Profile: '99+'})).toEqual([
      {id: 'Home', type: 'home', label: 'Home'},
      {id: 'Recipes', type: 'recipes', label: 'Recipes', badge: '3'},
      {id: 'Meals', type: 'meals', label: 'Meals'},
      {id: 'Add', type: 'add', label: 'Add'},
      {id: 'Profile', type: 'profile', label: 'Profile', badge: '99+'},
    ]);
    // No badge map: every tab renders badge-free, as before.
    expect(shellTabs(false).every(tab => !('badge' in tab))).toBe(true);
  });

  it('includes the conditional Feedback section only when shown', () => {
    expect(shellTabs(true).map(tab => tab.id)).toEqual([
      'Home',
      'Recipes',
      'Meals',
      'Add',
      'Feedback',
      'Profile',
    ]);
    expect(shellTabs(true).find(tab => tab.id === 'Feedback')?.type).toBe(
      'feedback',
    );
  });
});

const tabState = (
  activeTabName: string,
  nestedRoutes?: string[],
  nestedIndex?: number,
): ShellTabState => ({
  index: ['Home', 'Recipes', 'Meals', 'Add', 'Profile'].indexOf(activeTabName),
  routes: ['Home', 'Recipes', 'Meals', 'Add', 'Profile'].map(name => ({
    name,
    ...(name === activeTabName && nestedRoutes
      ? {
          state: {
            index: nestedIndex ?? nestedRoutes.length - 1,
            routes: nestedRoutes.map(routeName => ({name: routeName})),
          },
        }
      : null),
  })),
});

describe('deriveShellSurface', () => {
  it('is standard with no tab before the tab state exists', () => {
    expect(deriveShellSurface(undefined)).toEqual({
      activeTabId: null,
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: null,
    });
    expect(deriveShellSurface({routes: []})).toEqual({
      activeTabId: null,
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('defaults to the first tab when the state carries no index', () => {
    expect(
      deriveShellSurface({routes: [{name: 'Home'}, {name: 'Recipes'}]}),
    ).toEqual({
      activeTabId: 'Home',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: 'Home',
    });
  });

  it('falls back to the first tab when the index is out of range', () => {
    expect(
      deriveShellSurface({index: 9, routes: [{name: 'Home'}]}),
    ).toEqual({
      activeTabId: 'Home',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: 'Home',
    });
  });

  it('treats a tab whose stack state is empty as a single-screen tab', () => {
    expect(
      deriveShellSurface({
        index: 0,
        routes: [{name: 'Recipes', state: {routes: []}}],
      }),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: 'Recipes',
    });
  });

  it('defaults a stack to its top route when it carries no index', () => {
    expect(
      deriveShellSurface({
        index: 0,
        routes: [
          {
            name: 'Recipes',
            state: {routes: [{name: 'RecipesList'}, {name: 'RecipeDetail'}]},
          },
        ],
      }),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: 'Recipe',
      backRouteName: 'RecipesList',
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('stays on the tab when the stack index points past its routes', () => {
    expect(
      deriveShellSurface({
        index: 0,
        routes: [
          {
            name: 'Recipes',
            state: {index: 5, routes: [{name: 'RecipesList'}]},
          },
        ],
      }),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('gives a drill surface no back route when the route below it is absent', () => {
    // A sparse stack state (a hole where the previous route sat):
    // the surface exists but nothing below it can be named.
    const sparseRoutes: {name: string}[] = [{name: 'RecipesList'}];
    sparseRoutes[2] = {name: 'RecipeDetail'};
    expect(
      deriveShellSurface({
        index: 0,
        routes: [{name: 'Recipes', state: {index: 2, routes: sparseRoutes}}],
      }),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: 'Recipe',
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('gives an unlisted drill surface no title but keeps its back route', () => {
    expect(
      deriveShellSurface(
        tabState('Recipes', ['RecipesList', 'FutureSurface']),
      ),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: 'RecipesList',
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('selects a single-screen tab with no contextual header', () => {
    expect(deriveShellSurface(tabState('Home'))).toEqual({
      activeTabId: 'Home',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: 'Home',
    });
  });

  it('selects a tab at its stack root with no contextual header', () => {
    expect(deriveShellSurface(tabState('Recipes', ['RecipesList']))).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: 'RecipesList',
    });
  });

  it('gives a drill surface its contextual title and back route', () => {
    expect(
      deriveShellSurface(tabState('Recipes', ['RecipesList', 'RecipeDetail'])),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: 'Recipe',
      backRouteName: 'RecipesList',
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('backs a deeper drill to the route below it, not the root', () => {
    expect(
      deriveShellSurface(
        tabState('Add', ['AddScreen', 'ImportUrl', 'ImportReview']),
      ),
    ).toEqual({
      activeTabId: 'Add',
      presentation: 'standard',
      drillTitle: 'Review Import',
      backRouteName: 'ImportUrl',
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('exposes the recipeId on a RecipeDetail drill (#881)', () => {
    expect(
      deriveShellSurface({
        index: 0,
        routes: [
          {
            name: 'Recipes',
            state: {
              index: 1,
              routes: [
                {name: 'RecipesList'},
                {name: 'RecipeDetail', params: {recipeId: 'recipe-1'}},
              ],
            },
          },
        ],
      }),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: 'Recipe',
      backRouteName: 'RecipesList',
      detailRecipeId: 'recipe-1',
      rootRouteName: null,
    });
  });

  it('gives a RecipeDetail with no recipeId param no detail recipe (#881)', () => {
    expect(
      deriveShellSurface(tabState('Recipes', ['RecipesList', 'RecipeDetail'])),
    ).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: 'Recipe',
      backRouteName: 'RecipesList',
      detailRecipeId: null,
      rootRouteName: null,
    });
  });

  it('does not leak another drill route recipeId into the detail recipe (#881)', () => {
    expect(
      deriveShellSurface({
        index: 0,
        routes: [
          {
            name: 'Recipes',
            state: {
              index: 1,
              routes: [
                {name: 'RecipesList'},
                {name: 'EditRecipe', params: {recipeId: 'recipe-1'}},
              ],
            },
          },
        ],
      }).detailRecipeId,
    ).toBeNull();
  });

  it.each(['CookingMode', 'MealCookingMode', 'DiscoveryDeck'])(
    'renders %s immersive: no tab selected, no drill header',
    routeName => {
      const tab = routeName === 'MealCookingMode' ? 'Meals' : 'Recipes';
      const root = routeName === 'MealCookingMode' ? 'MealsHub' : 'RecipesList';
      expect(deriveShellSurface(tabState(tab, [root, routeName]))).toEqual({
        activeTabId: null,
        presentation: 'immersive',
        drillTitle: null,
        backRouteName: null,
        detailRecipeId: null,
        rootRouteName: null,
      });
    },
  );
});
