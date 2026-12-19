import type {Meta, StoryObj} from '@storybook/react-vite';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';

import {RecipePageHead} from './RecipePageHead.js';

/**
 * Stories for RecipePageHead (#1128 tranche 3 backfill): the
 * public recipe page's head — the shared head config rendered by
 * PageHead plus the Recipe JSON-LD inline script — so the stories
 * are head-only, like PageHead's stories. The recipe fixture is
 * the web test fixture, shaped into a PublicRecipeDetail the same
 * way RecipePageHead's tests shape it.
 */
const meta: Meta<typeof RecipePageHead> = {
  title: 'Hosts/Web/RecipePageHead',
  component: RecipePageHead,
};

export default meta;
type Story = StoryObj<typeof RecipePageHead>;

const {userId: _userId, ...detail} = makeRecipeDetail({
  title: 'SEO Pasta',
  description: 'A public pasta recipe.',
  imageUrl: 'https://cdn.example/pasta.jpg',
  visibility: 'public',
});
const publicRecipe = {...detail, authorDisplayName: 'Chef Alex'};

export const WithImage: Story = {
  args: {
    recipe: publicRecipe,
    canonicalUrl: 'https://www.eciperay.com/recipe/r1/seo-pasta',
  },
};

export const WithoutImage: Story = {
  args: {
    recipe: {...publicRecipe, imageUrl: null},
    canonicalUrl: 'https://www.eciperay.com/recipe/r1/seo-pasta',
  },
};
