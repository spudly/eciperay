import {queryKeys} from './queryKeys.js';

const emptyFilters = {
  search: '',
  ingredient: '',
  minCalories: null,
  maxCalories: null,
  minProteinG: null,
  maxProteinG: null,
  minSatiety: null,
  maxSatiety: null,
  sort: 'newest',
  sortDir: 'desc',
};

describe('queryKeys', () => {
  test('returns stable key tuples', () => {
    expect(queryKeys.recipeLists()).toEqual(['recipes']);
    expect(queryKeys.recipes()).toEqual(['recipes', emptyFilters]);
    expect(queryKeys.recipes('pasta')).toEqual(['recipes', {search: 'pasta'}]);
    expect(queryKeys.recipes({search: 'pasta', sort: 'satiety'})).toEqual([
      'recipes',
      {...emptyFilters, search: 'pasta', sort: 'satiety'},
    ]);
    expect(queryKeys.recipe('r1')).toEqual(['recipe', 'r1']);
    expect(queryKeys.versions('r1')).toEqual(['versions', 'r1']);
    expect(queryKeys.version('r1', 'v1')).toEqual(['version', 'r1', 'v1']);
    expect(queryKeys.cookLogs('r1', 'v1')).toEqual(['cookLogs', 'r1', 'v1']);
    expect(queryKeys.nutrition('r1')).toEqual(['nutrition', 'r1']);
    expect(queryKeys.tags()).toEqual(['tags']);
    expect(queryKeys.adminDataQuality()).toEqual(['adminDataQuality']);
    expect(queryKeys.adminUsers()).toEqual(['adminUsers']);
    expect(queryKeys.publicRecipe('r1', 'pasta', 'token')).toEqual([
      'publicRecipe',
      'r1',
      {slug: 'pasta', shareToken: 'token'},
    ]);
    expect(queryKeys.publicRecipe('r1')).toEqual([
      'publicRecipe',
      'r1',
      {slug: '', shareToken: ''},
    ]);
    expect(queryKeys.sharedWithMe()).toEqual(['sharedWithMe', emptyFilters]);
    expect(queryKeys.recipeComments('r1')).toEqual([
      'recipeComments',
      'r1',
      {shareToken: ''},
    ]);
    expect(queryKeys.recipeComments('r1', 'tok')).toEqual([
      'recipeComments',
      'r1',
      {shareToken: 'tok'},
    ]);
    expect(queryKeys.publicRecipeDiscovery()).toEqual([
      'publicRecipeDiscovery',
      emptyFilters,
    ]);
    expect(queryKeys.publicRecipeDiscovery('curry', 'rating')).toEqual([
      'publicRecipeDiscovery',
      {...emptyFilters, search: 'curry', sort: 'rating'},
    ]);
    expect(queryKeys.meals()).toEqual(['meals']);
    expect(queryKeys.meal('m1')).toEqual(['meal', 'm1']);
    expect(queryKeys.mealCookPlan('m1')).toEqual(['mealCookPlan', 'm1']);
    expect(queryKeys.mealPlans()).toEqual(['mealPlans']);
    expect(queryKeys.mealPlan('p1')).toEqual(['mealPlan', 'p1']);
    expect(queryKeys.mealPlanShoppingList('p1')).toEqual([
      'mealPlanShoppingList',
      'p1',
    ]);
    expect(queryKeys.nutritionGoals()).toEqual(['nutritionGoals']);
    expect(queryKeys.personalAccessTokens()).toEqual(['personalAccessTokens']);
    expect(queryKeys.entitlement('user-1')).toEqual(['entitlement', 'user-1']);
    expect(queryKeys.entitlement('user-2')).not.toEqual(
      queryKeys.entitlement('user-1'),
    );
    expect(queryKeys.authorDisplay('user-1')).toEqual([
      'authorDisplay',
      'user-1',
    ]);
    expect(queryKeys.authorDisplay('user-2')).not.toEqual(
      queryKeys.authorDisplay('user-1'),
    );
  });
});

describe('queryKeys user-scoped keys (#779 coverage)', () => {
  test('discovery keys key on the user id (#794 tranche 1)', () => {
    expect(queryKeys.discoveryFeed('user-1')).toEqual([
      'discoveryFeed',
      'user-1',
    ]);
    expect(queryKeys.savedRecipes('user-1')).toEqual([
      'savedRecipes',
      'user-1',
    ]);
    expect(queryKeys.hiddenRecipes('user-1')).toEqual([
      'hiddenRecipes',
      'user-1',
    ]);
    expect(queryKeys.discoveryFeed('user-2')).not.toEqual(
      queryKeys.discoveryFeed('user-1'),
    );
    expect(queryKeys.savedRecipes('user-2')).not.toEqual(
      queryKeys.savedRecipes('user-1'),
    );
    expect(queryKeys.hiddenRecipes('user-2')).not.toEqual(
      queryKeys.hiddenRecipes('user-1'),
    );
    expect(queryKeys.following('user-1')).toEqual(['following', 'user-1']);
    expect(queryKeys.following('user-2')).not.toEqual(
      queryKeys.following('user-1'),
    );
  });

  test('ingredientNames keys on the user id (#794 tranche 3)', () => {
    expect(queryKeys.ingredientNames('user-1')).toEqual([
      'ingredientNames',
      'user-1',
    ]);
    expect(queryKeys.ingredientNames('user-2')).not.toEqual(
      queryKeys.ingredientNames('user-1'),
    );
  });

  test('showLess, currentUser, and familySharing key on the user id', () => {
    expect(queryKeys.showLess('user-1')).toEqual(['showLess', 'user-1']);
    expect(queryKeys.currentUser('user-1')).toEqual(['currentUser', 'user-1']);
    expect(queryKeys.familySharing('user-1')).toEqual([
      'familySharing',
      'user-1',
    ]);
    expect(queryKeys.showLess('user-2')).not.toEqual(
      queryKeys.showLess('user-1'),
    );
    expect(queryKeys.currentUser('user-2')).not.toEqual(
      queryKeys.currentUser('user-1'),
    );
    expect(queryKeys.familySharing('user-2')).not.toEqual(
      queryKeys.familySharing('user-1'),
    );
  });
});
