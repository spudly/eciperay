import type {PublicRecipeDiscoveryItem} from '@eciperay/types';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';

import {
  buildRecipesPageProps,
  buildSignedInRecipesPageProps,
} from './buildRecipesPageProps.js';

const makeDiscoveryItem = (
  overrides: Partial<PublicRecipeDiscoveryItem> = {},
): PublicRecipeDiscoveryItem => ({
  id: 'recipe-uuid-1',
  slug: 'pasta',
  title: 'Test Recipe',
  description: 'A test recipe',
  servings: 4,
  prepTimeMin: 15,
  cookTimeMin: 30,
  imageUrl: null,
  visibility: 'public',
  authorDisplayName: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
  tags: [],
  communityRating: null,
  calories: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  fiberG: null,
  satietyScore: null,
  nutritionStatus: null,
  ...overrides,
});

describe('buildRecipesPageProps', () => {
  test('maps the public first paint: title, defaults, and permalink hrefs', () => {
    const props = buildRecipesPageProps([makeDiscoveryItem()]);

    expect(props.variant).toBe('public');
    expect(props.title).toBe('Discover recipes');
    expect(props.loading).toBe(false);
    expect(props.errorMessage).toBeNull();
    expect(props.search).toBe('');
    expect(props.sort).toBe('newest');
    expect(props.sortDir).toBe('desc');
    expect(props.recipes).toHaveLength(1);
    expect(props.recipes?.[0]?.id).toBe('recipe-uuid-1');
    expect(props.recipes?.[0]?.title).toBe('Test Recipe');
    expect(props.recipes?.[0]?.href).toBe('/recipe/recipe-uuid-1/pasta');
    // No page-level footer since #793: the AppShellPage wrap carries
    // the shared footer (see buildAppShellProps).
    expect(props.footer).toBeUndefined();
  });

  test('intent callbacks are inert no-ops in server-rendered props', () => {
    const props = buildRecipesPageProps([]);
    expect(() => {
      props.onLoadMore?.();
      props.onSearchChange?.('soup');
      props.onIngredientChange?.('pasta');
      props.onMinCaloriesChange?.('100');
      props.onMaxCaloriesChange?.('500');
      props.onMinSatietyChange?.('1');
      props.onMaxSatietyChange?.('5');
      props.onSortChange?.('newest');
      props.onSortDirChange?.('asc');
    }).not.toThrow();
  });

  test('includes the author byline only when the author has a display name', () => {
    const named = buildRecipesPageProps([
      makeDiscoveryItem({authorDisplayName: '  Ada Cook  '}),
    ]);
    expect(named.recipes?.[0]?.subtitle).toContain('By Ada Cook · ');

    const anonymous = buildRecipesPageProps([makeDiscoveryItem()]);
    expect(anonymous.recipes?.[0]?.subtitle).not.toContain('By ');
  });

  test('an empty feed maps to no recipes (the page renders its empty state)', () => {
    const props = buildRecipesPageProps([]);
    expect(props.recipes).toEqual([]);
    expect(props.emptyMessage).toContain('No public recipes yet');
  });
});

describe('buildSignedInRecipesPageProps', () => {
  test('maps own rows first, then shared rows with badge and permalink hrefs, then discovery', () => {
    const own = makeRecipeDetail({title: 'Mine', slug: 'mine', cookTimeMin: null});
    const shared = makeRecipeDetail({
      title: 'Theirs',
      slug: 'theirs',
      sharedVia: 'individual',
    });
    const family = makeRecipeDetail({
      title: 'Fam',
      slug: 'fam',
      sharedVia: 'family',
    });

    const props = buildSignedInRecipesPageProps({
      own: [own],
      shared: [shared, family],
      discovery: [makeDiscoveryItem({authorDisplayName: 'Ada Cook'})],
    });

    expect(props.variant).toBe('signed-in');
    expect(props.discoveryRecipes?.[0]?.subtitle).toContain('By Ada Cook · ');
    expect(props.ownTitle).toBe('Your recipes');
    expect(props.discoveryTitle).toBe('Discover');
    expect(props.ownRecipes?.map(item => item.title)).toEqual([
      'Mine',
      'Theirs',
      'Fam',
    ]);
    expect(props.ownRecipes?.[0]?.href).toBe(`/recipes/${own.id}/mine`);
    expect(props.ownRecipes?.[0]?.badgeLabel).toBeUndefined();
    expect(props.ownRecipes?.[1]?.href).toBe(`/recipe/${shared.id}/theirs`);
    expect(props.ownRecipes?.[1]?.badgeLabel).toBe('Shared');
    expect(props.ownRecipes?.[2]?.badgeLabel).toBe('Family');
    expect(props.discoveryRecipes?.[0]?.title).toBe('Test Recipe');

    // A reserved slug (an action subroute name) is disambiguated in
    // the own-row href, mirroring the client's buildRecipePath.
    const reserved = buildSignedInRecipesPageProps({
      own: [makeRecipeDetail({title: 'Cook', slug: 'cook'})],
      shared: [],
      discovery: [],
    });
    expect(reserved.ownRecipes?.[0]?.href).toContain('/cook-recipe');
    expect(props.loadingOwn).toBe(false);
    expect(props.ownErrorMessage).toBeNull();
  });
});
