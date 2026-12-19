import type {Meta, StoryObj} from '@storybook/react-vite';

import {unifiedLandingGuestFixture} from './tranche2PageFixtures.js';
import {UnifiedLandingPageGuestLead} from './UnifiedLandingPageGuestLead.js';

/**
 * Stories for UnifiedLandingPageGuestLead (#1128 tranche 2 backfill):
 * the unified landing page's guest lead — hero title/subtitle plus
 * the sign-in / sign-up CTAs. They run in the web host's Storybook,
 * which globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageGuestLead> = {
  title: 'Landing/UnifiedLandingPageGuestLead',
  component: UnifiedLandingPageGuestLead,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageGuestLead>;

export const Default: Story = {
  args: {...unifiedLandingGuestFixture},
};

export const SignInOnly: Story = {
  args: {
    heroTitle: unifiedLandingGuestFixture.heroTitle,
    heroSubtitle: unifiedLandingGuestFixture.heroSubtitle,
    signInCta: unifiedLandingGuestFixture.signInCta,
  },
};
