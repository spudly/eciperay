import type {Meta, StoryObj} from '@storybook/react-vite';

import {UnifiedLandingPageExamplesCarousel} from './UnifiedLandingPageExamplesCarousel.js';

/**
 * Stories for UnifiedLandingPageExamplesCarousel (#1128 tranche 2
 * backfill): the auto-rotating example carousel inside a showcase —
 * one slide per example, with Previous/Next buttons and dots when
 * there is more than one. They run in the web host's Storybook,
 * which globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageExamplesCarousel> = {
  title: 'Landing/UnifiedLandingPageExamplesCarousel',
  component: UnifiedLandingPageExamplesCarousel,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageExamplesCarousel>;

const examples = [
  {label: 'Lighter', prompt: 'Make it lighter', result: 'Done — swapped in yogurt.'},
  {label: 'Spicier', prompt: 'Make it spicier', result: 'Done — added chiltepin.'},
  {label: 'Quicker', prompt: 'Make it in 20 minutes'},
];

export const MultipleExamples: Story = {
  args: {label: 'Tweak any recipe examples', examples},
};

export const SingleExample: Story = {
  args: {label: 'Plan the week examples', examples: examples.slice(0, 1)},
};
