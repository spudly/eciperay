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
    });
  });

  it('selects a single-screen tab with no contextual header', () => {
    expect(deriveShellSurface(tabState('Home'))).toEqual({
      activeTabId: 'Home',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
    });
  });

  it('selects a tab at its stack root with no contextual header', () => {
    expect(deriveShellSurface(tabState('Recipes', ['RecipesList']))).toEqual({
      activeTabId: 'Recipes',
      presentation: 'standard',
      drillTitle: null,
      backRouteName: null,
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
    });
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
      });
    },
  );
});
