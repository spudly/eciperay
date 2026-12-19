import type {Meta, StoryObj} from '@storybook/react-vite';

import {UnifiedLandingPageShowcase} from './UnifiedLandingPageShowcase.js';
import type {UnifiedLandingPageFeature} from './UnifiedLandingPageTypes.js';

/**
 * Stories for UnifiedLandingPageShowcase (#1128 tranche 2 backfill):
 * one feature showcase of the unified landing page — photo, pitch,
 * CTA, and the feature's examples and comparison where it carries
 * them. They run in the web host's Storybook, which globs
 * @eciperay/client stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageShowcase> = {
  title: 'Landing/UnifiedLandingPageShowcase',
  component: UnifiedLandingPageShowcase,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageShowcase>;

const featureWithExtras: UnifiedLandingPageFeature = {
  title: 'Tweak any recipe',
  description: 'Make a recipe your own and keep the original beside it.',
  detail: 'Every change is tracked, so you can always go back.',
  href: '/signup',
  ctaLabel: 'Start tweaking',
  imageUrl: 'https://example.com/tweak.jpg',
  imageAlt: 'A recipe being tweaked',
  examplesTitle: 'See it in action',
  examples: [
    {label: 'Lighter', prompt: 'Make it lighter', result: 'Done — swapped in yogurt.'},
    {label: 'Spicier', prompt: 'Make it spicier', result: 'Done — added chiltepin.'},
  ],
  comparison: {
    toggleLabel: 'Show tweaked version',
    beforeLabel: 'Original',
    beforeText: 'The recipe as written.',
    afterLabel: 'Tweaked',
    afterText: 'The recipe as you made it.',
  },
};

const plainFeature: UnifiedLandingPageFeature = {
  title: 'Plan the week',
  description: 'Drag dinners onto the week and get one shopping list.',
  href: '/signup',
  ctaLabel: 'Plan a week',
};

export const ImageLeft: Story = {
  args: {feature: featureWithExtras, imageSide: 'left'},
};

export const ImageRight: Story = {
  args: {feature: featureWithExtras, imageSide: 'right'},
};

export const WithoutExtras: Story = {
  args: {feature: plainFeature},
};
