import type {Meta, StoryObj} from '@storybook/react-vite';

import {StaticPageHead} from './StaticPageHead.js';

/**
 * Stories for StaticPageHead (#1128 tranche 3 backfill): the head
 * for a static public page, built from the shared head config for
 * the page's path — head-only, like PageHead's stories. An unknown
 * path has no config and renders nothing.
 */
const meta: Meta<typeof StaticPageHead> = {
  title: 'Hosts/Web/StaticPageHead',
  component: StaticPageHead,
};

export default meta;
type Story = StoryObj<typeof StaticPageHead>;

export const Recipes: Story = {args: {path: '/recipes'}};

export const Privacy: Story = {args: {path: '/privacy'}};

export const UnknownPath: Story = {args: {path: '/no-such-page'}};
