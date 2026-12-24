import type {Meta, StoryObj} from '@storybook/react-vite';

import {LogEntryCard} from './LogEntryCard.js';

/**
 * Stories for LogEntryCard (#1016): the cook-log entry card copied into the
 * host with RecipeDetailPage. They run in the web host's Storybook, which
 * globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof LogEntryCard> = {
  title: 'Components/LogEntryCard',
  component: LogEntryCard,
};

export default meta;
type Story = StoryObj<typeof LogEntryCard>;

export const Default: Story = {
  args: {dateLabel: 'Dec 20, 2026', starRating: 4, notes: 'Kids asked for seconds.'},
};

export const Loading: Story = {
  args: {dateLabel: 'Cook log', starRating: 5, notes: 'Cook log notes', loading: true},
};
