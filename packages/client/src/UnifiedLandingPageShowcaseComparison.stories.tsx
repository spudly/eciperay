import type {Meta, StoryObj} from '@storybook/react-vite';

import {UnifiedLandingPageShowcaseComparison} from './UnifiedLandingPageShowcaseComparison.js';

/**
 * Stories for UnifiedLandingPageShowcaseComparison (#1128 tranche 2
 * backfill): a showcase's before/after comparison, rendered through
 * a switch — off shows the before text, on shows the after text.
 * They run in the web host's Storybook, which globs @eciperay/client
 * stories since #1033.
 */
const meta: Meta<typeof UnifiedLandingPageShowcaseComparison> = {
  title: 'Landing/UnifiedLandingPageShowcaseComparison',
  component: UnifiedLandingPageShowcaseComparison,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPageShowcaseComparison>;

export const Default: Story = {
  args: {
    comparison: {
      toggleLabel: 'Show tweaked version',
      beforeLabel: 'Original',
      beforeText: 'The recipe as written.',
      afterLabel: 'Tweaked',
      afterText: 'The recipe as you made it.',
    },
  },
};
