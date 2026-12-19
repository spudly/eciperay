import type {Meta, StoryObj} from '@storybook/react-vite';

import {unifiedLandingSharedFixture} from './tranche2PageFixtures.js';
import {UnifiedLandingPageFeaturesSection} from './UnifiedLandingPageFeaturesSection.js';

/**
 * Stories for UnifiedLandingPageFeaturesSection (#1128 tranche 2
 * backfill): the unified landing page's feature showcases, one per
 * feature in array order with image sides alternating down the page.
 * They run in the web host's Storybook, which globs @eciperay/client
 * stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageFeaturesSection> = {
  title: 'Landing/UnifiedLandingPageFeaturesSection',
  component: UnifiedLandingPageFeaturesSection,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageFeaturesSection>;

export const Default: Story = {
  args: {
    featuresTitle: unifiedLandingSharedFixture.featuresTitle,
    features: unifiedLandingSharedFixture.features,
  },
};

export const SingleFeature: Story = {
  args: {
    featuresTitle: unifiedLandingSharedFixture.featuresTitle,
    features: unifiedLandingSharedFixture.features.slice(0, 1),
  },
};
