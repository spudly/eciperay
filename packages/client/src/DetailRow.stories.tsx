import type {Meta, StoryObj} from '@storybook/react-vite';

import {DetailRow} from './DetailRow.js';

/**
 * Stories for DetailRow (#1128 tranche 2 backfill): the label/value
 * detail row MealPlanDetailPage's nutrition-goal rows render through.
 * They run in the web host's Storybook, which globs @eciperay/client
 * stories since #1033.
 */
const meta: Meta<typeof DetailRow> = {
  title: 'Components/DetailRow',
  component: DetailRow,
};

export default meta;
type Story = StoryObj<typeof DetailRow>;

export const Default: Story = {
  args: {label: 'Calories', value: '520 kcal'},
};

export const LongValue: Story = {
  args: {
    label: 'Protein goal progress',
    value: '128 g of 130 g planned for today',
  },
};
