import type {PublicRecipeDiscoveryItem} from '@eciperay/types';
import type {Meta, StoryObj} from '@storybook/react-vite';

import {RecipesPageHead} from './RecipesPageHead.js';

/**
 * Stories for RecipesPageHead (#1128 tranche 3 backfill): the
 * public browse's ItemList JSON-LD as an inline script rendered
 * with the page — head-only, and only when at least two public
 * recipes are listed (Google's carousel minimum).
 */
const meta: Meta<typeof RecipesPageHead> = {
  title: 'Hosts/Web/RecipesPageHead',
  component: RecipesPageHead,
};

export default meta;
type Story = StoryObj<typeof RecipesPageHead>;

const makeDiscoveryItem = (
  overrides: Partial<PublicRecipeDiscoveryItem> = {},
): PublicRecipeDiscoveryItem => ({
  id: 'public-recipe-1',
  slug: 'shared-pasta',
  title: 'Shared Pasta',
  description: 'A public recipe',
  servings: 4,
  prepTimeMin: 10,
  cookTimeMin: 25,
  totalTimeMin: null,
  imageUrl: null,
  visibility: 'public',
  authorDisplayName: 'Chef Alex',
  updatedAt: '2024-01-01T00:00:00.000Z',
  tags: [],
  communityRating: null,
  satietyScore: null,
  nutritionStatus: null,
  calories: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  ...overrides,
});

export const TwoPublicRecipes: Story = {
  args: {
    recipes: [
      makeDiscoveryItem(),
      makeDiscoveryItem({
        id: 'public-recipe-2',
        slug: 'garden-salad',
        title: 'Garden Salad',
      }),
    ],
  },
};

export const TooFewPublicRecipes: Story = {
  args: {recipes: [makeDiscoveryItem()]},
};
