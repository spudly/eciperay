import type {Meta, StoryObj} from '@storybook/react-vite';

import {UnifiedLandingPageShowcaseExamples} from './UnifiedLandingPageShowcaseExamples.js';

/**
 * Stories for UnifiedLandingPageShowcaseExamples (#1128 tranche 2
 * backfill): a showcase's usage examples, rendered through the
 * examples carousel under an optional heading. They run in the web
 * host's Storybook, which globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageShowcaseExamples> = {
  title: 'Landing/UnifiedLandingPageShowcaseExamples',
  component: UnifiedLandingPageShowcaseExamples,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageShowcaseExamples>;

const examples = [
  {label: 'Lighter', prompt: 'Make it lighter', result: 'Done — swapped in yogurt.'},
  {label: 'Spicier', prompt: 'Make it spicier', result: 'Done — added chiltepin.'},
];

export const WithTitle: Story = {
  args: {title: 'See it in action', featureTitle: 'Tweak any recipe', examples},
};

export const WithoutTitle: Story = {
  args: {featureTitle: 'Tweak any recipe', examples},
};

export const Empty: Story = {
  args: {featureTitle: 'Tweak any recipe', examples: []},
};
