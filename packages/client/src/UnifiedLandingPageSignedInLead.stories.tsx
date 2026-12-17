import type {Meta, StoryObj} from '@storybook/react-vite';

import {unifiedLandingSignedInFixture} from './tranche2PageFixtures.js';
import {UnifiedLandingPageSignedInLead} from './UnifiedLandingPageSignedInLead.js';

/**
 * Stories for UnifiedLandingPageSignedInLead (#1128 tranche 2
 * backfill): the unified landing page's signed-in lead — title,
 * today's meal plan, and the recent-recipes list with its loading
 * and empty states. They run in the web host's Storybook, which globs
 * @eciperay/client stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageSignedInLead> = {
  title: 'Landing/UnifiedLandingPageSignedInLead',
  component: UnifiedLandingPageSignedInLead,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageSignedInLead>;

const noop = () => {
  /* noop */
};

export const Default: Story = {
  render: () => (
    <UnifiedLandingPageSignedInLead
      {...unifiedLandingSignedInFixture}
      onLogCookPress={noop}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <UnifiedLandingPageSignedInLead
      {...unifiedLandingSignedInFixture}
      todaysMealPlan={null}
      recentRecipes={[]}
      onLogCookPress={noop}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <UnifiedLandingPageSignedInLead
      {...unifiedLandingSignedInFixture}
      recentRecipes={[]}
      loadingRecent
      onLogCookPress={noop}
    />
  ),
};
