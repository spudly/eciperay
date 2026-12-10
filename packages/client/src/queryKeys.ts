import type {RecipeListFilters} from './recipesListUrl.js';

const normalizeFilters = (filters: RecipeListFilters = {}) => ({
  search: filters.search ?? '',
  ingredient: filters.ingredient ?? '',
  minCalories: filters.minCalories ?? null,
  maxCalories: filters.maxCalories ?? null,
  minProteinG: filters.minProteinG ?? null,
  maxProteinG: filters.maxProteinG ?? null,
  minSatiety: filters.minSatiety ?? null,
  maxSatiety: filters.maxSatiety ?? null,
  sort: filters.sort ?? 'newest',
  sortDir: filters.sortDir ?? 'desc',
});

export const queryKeys = {
  recipeLists: () => ['recipes'] as const,
  recipes: (filters: RecipeListFilters | string = {}) => {
    if (typeof filters === 'string') {
      return ['recipes', {search: filters}] as const;
    }
    return ['recipes', normalizeFilters(filters)] as const;
  },
  // The meal / meal-plan form recipe search caches a flat RecipeDetail[]
  // (all matching pages of server-side search results — #359), while the recipe list
  // caches an infinite-query
  // {pages, pageParams} shape under queryKeys.recipes(filters). The two
  // MUST NOT share a key: the default list filters normalize to exactly
  // {sort: 'newest', sortDir: 'desc'}, so when the picker used
  // queryKeys.recipes({sort: 'newest', sortDir: 'desc'}) each consumer read
  // the other's cached shape and crashed (#171, #172). This key stays under
  // the ['recipes'] prefix so invalidateRecipeQueries still refreshes it.
  recipeFormSearch: (search: string) =>
    [
      'recipes',
      'form-search',
      {search: search.trim(), sort: 'newest', sortDir: 'desc'},
    ] as const,
  recipe: (id: string) => ['recipe', id] as const,
  versions: (recipeId: string) => ['versions', recipeId] as const,
  version: (recipeId: string, versionId: string) =>
    ['version', recipeId, versionId] as const,
  cookLogs: (recipeId: string, versionId: string) =>
    ['cookLogs', recipeId, versionId] as const,
  showLess: (userId: string) => ['showLess', userId] as const,
  discoveryFeed: (userId: string) => ['discoveryFeed', userId] as const,
  savedRecipes: (userId: string) => ['savedRecipes', userId] as const,
  hiddenRecipes: (userId: string) => ['hiddenRecipes', userId] as const,
  following: (userId: string) => ['following', userId] as const,
  ingredientNames: (userId: string) => ['ingredientNames', userId] as const,
  nutrition: (id: string) => ['nutrition', id] as const,
  tags: () => ['tags'] as const,
  adminDataQuality: () => ['adminDataQuality'] as const,
  adminUsers: () => ['adminUsers'] as const,
  currentUser: (userId: string) => ['currentUser', userId] as const,
  publicRecipe: (id: string, slug?: string, shareToken?: string) =>
    [
      'publicRecipe',
      id,
      {slug: slug ?? '', shareToken: shareToken ?? ''},
    ] as const,
  sharedWithMe: (filters: RecipeListFilters = {}) =>
    ['sharedWithMe', normalizeFilters(filters)] as const,
  // #885: this key is viewer-independent BY DESIGN, unlike
  // publicRecipe. Both comment list routes — the requireAuth list and
  // the optionalAuth public list — build the payload from the comment
  // rows and the recipe's content revision only
  // (mapRowToRecipeComment takes no viewer), so the payload is
  // identical for every viewer; the viewer-relative fields
  // (canEdit / canDelete) are derived client-side from the session in
  // useRecipeCommentsProps at render time, never cached. A response
  // cached for one viewer is therefore correct for any other.
  recipeComments: (recipeId: string, shareToken?: string) =>
    ['recipeComments', recipeId, {shareToken: shareToken ?? ''}] as const,
  publicRecipeDiscovery: (
    filters: RecipeListFilters | string = {},
    sort = 'newest',
  ) => {
    if (typeof filters === 'string') {
      return [
        'publicRecipeDiscovery',
        normalizeFilters({
          search: filters,
          sort: sort as RecipeListFilters['sort'],
        }),
      ] as const;
    }
    return ['publicRecipeDiscovery', normalizeFilters(filters)] as const;
  },
  meals: () => ['meals'] as const,
  meal: (id: string) => ['meal', id] as const,
  mealCookPlan: (id: string) => ['mealCookPlan', id] as const,
  mealPlans: () => ['mealPlans'] as const,
  mealPlan: (id: string) => ['mealPlan', id] as const,
  mealPlanShoppingList: (id: string) => ['mealPlanShoppingList', id] as const,
  nutritionGoals: () => ['nutritionGoals'] as const,
  authorDisplay: (userId: string) => ['authorDisplay', userId] as const,
  personalAccessTokens: () => ['personalAccessTokens'] as const,
  familySharing: (userId: string) => ['familySharing', userId] as const,
  entitlement: (userId: string) => ['entitlement', userId] as const,
};
