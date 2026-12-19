import type {Meta, StoryObj} from '@storybook/react-vite';

import {unifiedLandingSharedFixture} from './tranche2PageFixtures.js';
import {UnifiedLandingPageRecipeRailSection} from './UnifiedLandingPageRecipeRailSection.js';

/**
 * Stories for UnifiedLandingPageRecipeRailSection (#1128 tranche 2
 * backfill): the unified landing page's public recipe rail — recipe
 * cards in the host's order, an empty message, and loading rows.
 * They run in the web host's Storybook, which globs @eciperay/client
 * stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageRecipeRailSection> = {
  title: 'Landing/UnifiedLandingPageRecipeRailSection',
  component: UnifiedLandingPageRecipeRailSection,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageRecipeRailSection>;

export const WithRecipes: Story = {
  args: {
    recipeRailTitle: unifiedLandingSharedFixture.recipeRailTitle,
    recipeRail: unifiedLandingSharedFixture.recipeRail,
    recipeRailEmptyMessage:
      unifiedLandingSharedFixture.recipeRailEmptyMessage,
  },
};

export const Empty: Story = {
  args: {
    recipeRailTitle: unifiedLandingSharedFixture.recipeRailTitle,
    recipeRail: [],
    recipeRailEmptyMessage:
      unifiedLandingSharedFixture.recipeRailEmptyMessage,
  },
};

export const Loading: Story = {
  args: {
    recipeRailTitle: unifiedLandingSharedFixture.recipeRailTitle,
    recipeRail: [],
    loadingRecipeRail: true,
  },
};
