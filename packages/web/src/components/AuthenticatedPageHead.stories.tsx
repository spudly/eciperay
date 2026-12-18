import type {Meta, StoryObj} from '@storybook/react-vite';

import {AuthenticatedPageHead} from './AuthenticatedPageHead.js';

/**
 * Stories for AuthenticatedPageHead (#1128 tranche 3 backfill): the
 * authenticated shell's head (title + noindex, no social cards),
 * rendered through PageHead — head-only, like PageHead's stories.
 */
const meta: Meta<typeof AuthenticatedPageHead> = {
  title: 'Hosts/Web/AuthenticatedPageHead',
  component: AuthenticatedPageHead,
};

export default meta;
type Story = StoryObj<typeof AuthenticatedPageHead>;

export const ShellDefault: Story = {};

export const WithPageTitle: Story = {
  args: {pageTitle: 'Profile'},
};
