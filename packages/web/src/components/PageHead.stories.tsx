import {
  buildAuthenticatedPageHead,
  buildPublicPageHead,
} from '@eciperay/client';
import type {Meta, StoryObj} from '@storybook/react-vite';

import {PageHead} from './PageHead.js';

/**
 * Stories for PageHead (#1128 tranche 3 backfill): the component
 * renders a shared PageHeadConfig as document head elements, so the
 * stories are head-only — React hoists the title/meta/link elements
 * into the document head and nothing renders in the page body.
 */
const meta: Meta<typeof PageHead> = {
  title: 'Hosts/Web/PageHead',
  component: PageHead,
};

export default meta;
type Story = StoryObj<typeof PageHead>;

const publicConfig = buildPublicPageHead(
  'https://www.eciperay.com',
  '/recipes',
) ?? {title: 'Discover recipes | Eciperay', robots: 'index, follow' as const};

export const PublicPage: Story = {
  args: {config: publicConfig},
};

export const AuthenticatedPage: Story = {
  args: {config: buildAuthenticatedPageHead('My recipes')},
};

export const Minimal: Story = {
  args: {config: {title: 'Eciperay', robots: 'noindex, nofollow'}},
};
