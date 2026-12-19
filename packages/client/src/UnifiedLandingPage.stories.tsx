import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './tagsFixtures.js';
import {
  unifiedLandingGuestFixture,
  unifiedLandingSharedFixture,
  unifiedLandingSignedInFixture,
} from './tranche2PageFixtures.js';
import {UnifiedLandingPage} from './UnifiedLandingPage.js';

/**
 * Stories for the migrated UnifiedLandingPage (#1022, DS #1137),
 * adapted from design-system `main` beside the page copy; they run in
 * the web host's Storybook (#1033). One page, two auth variants; both
 * share the public recipe rail and the feature showcases.
 */
const meta: Meta<typeof UnifiedLandingPage> = {
  title: 'Pages/UnifiedLandingPage',
  component: UnifiedLandingPage,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPage>;

const noop = () => {
  /* noop */
};

export const Guest: Story = {
  render: () => (
    <UnifiedLandingPage
      footer={eciperayFooterFixture}
      {...unifiedLandingSharedFixture}
      {...unifiedLandingGuestFixture}
    />
  ),
};

export const SignedIn: Story = {
  render: () => (
    <UnifiedLandingPage
      footer={eciperayFooterFixture}
      {...unifiedLandingSharedFixture}
      {...unifiedLandingSignedInFixture}
      onLogCookPress={noop}
    />
  ),
};

export const SignedInEmpty: Story = {
  render: () => (
    <UnifiedLandingPage
      footer={eciperayFooterFixture}
      {...unifiedLandingSharedFixture}
      recipeRail={[]}
      {...unifiedLandingSignedInFixture}
      todaysMealPlan={null}
      recentRecipes={[]}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <UnifiedLandingPage
      footer={eciperayFooterFixture}
      {...unifiedLandingSharedFixture}
      {...unifiedLandingSignedInFixture}
      recentRecipes={[]}
      loadingRecent
      loadingRecipeRail
    />
  ),
};
