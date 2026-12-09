import type {PublicRecipeDiscoveryItem} from '@eciperay/types';

import {renderStreamToHtml} from '../test/renderStreamToHtml.js';
import {makeRecipeDetail} from '../test/fixtures/recipe.js';

import type {RecipesPageData} from './loadRecipesPageData.js';
import {
  renderRecipesStream,
  renderRecipesStreamDeterministic,
} from './renderRecipes.js';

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
  totalTimeMin: null,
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

const publicData = (
  discovery: PublicRecipeDiscoveryItem[] = [makeDiscoveryItem()],
): RecipesPageData => ({discovery, signedIn: null});

const signedInData = (): RecipesPageData => ({
  discovery: [makeDiscoveryItem({title: 'Discovery Dish'})],
  signedIn: {
    own: [makeRecipeDetail({title: 'My Dish', slug: 'mine'})],
    shared: [
      makeRecipeDetail({
        title: 'Shared Dish',
        slug: 'theirs',
        sharedVia: 'individual',
      }),
    ],
    isAdmin: false,
    displayName: 'Test User',
    email: 'test@example.com',
  },
});

describe('renderRecipesStream', () => {
  test('renders the public browse page to HTML in-process', async () => {
    const html = await renderStreamToHtml(options =>
      renderRecipesStream(publicData(), options),
    );

    expect(html).toContain('Test Recipe');
    expect(html).toContain('Discover recipes');
  });

  test('renders the AppShellPage header with the public nav and Sign in action', async () => {
    const html = await renderStreamToHtml(options =>
      renderRecipesStream(publicData(), options),
    );

    expect(html).toContain('Eciperay');
    expect(html).toContain('Sign in');
    expect(html).toContain('Home');
    // Signed-out nav has no signed-in-only destinations.
    expect(html).not.toContain('Profile');
  });

  test('renders the deterministic variant to HTML in-process', async () => {
    const html = await renderStreamToHtml(options =>
      renderRecipesStreamDeterministic(publicData(), options),
    );

    expect(html).toContain('Test Recipe');
    expect(html).toContain('Discover recipes');
  });

  test('renders a canonical link tag for /recipes', async () => {
    const html = await renderStreamToHtml(options =>
      renderRecipesStream(publicData(), options),
    );

    expect(html).toContain('rel="canonical"');
    expect(html).toContain('href="https://www.eciperay.com/recipes"');
  });

  test('the signed-in variant renders the shell header, own and shared sections, and discovery', async () => {
    const html = await renderStreamToHtml(options =>
      renderRecipesStream(signedInData(), options),
    );

    expect(html).toContain('My Dish');
    expect(html).toContain('Shared Dish');
    expect(html).toContain('Discovery Dish');
    expect(html).toContain('Your recipes');
    expect(html).toContain('Profile');
    // No Sign in header ACTION for a signed-in viewer (the footer's
    // Account column always carries a Sign in link, as on the client).
    expect(html).not.toContain('aria-label="Sign in"');
    // Non-admin: the admin-only Tags item stays hidden.
    expect(html).not.toContain('>Tags<');
  });

  test('an admin signed-in variant includes the Tags nav item', async () => {
    const data = signedInData();
    if (data.signedIn) {
      data.signedIn.isAdmin = true;
    }
    const html = await renderStreamToHtml(options =>
      renderRecipesStream(data, options),
    );

    expect(html).toContain('Tags');
  });

  test('the deterministic signed-in render is byte-identical across renders', async () => {
    const first = await renderStreamToHtml(options =>
      renderRecipesStreamDeterministic(signedInData(), options),
    );
    const second = await renderStreamToHtml(options =>
      renderRecipesStreamDeterministic(signedInData(), options),
    );

    expect(second).toBe(first);
  });
});
