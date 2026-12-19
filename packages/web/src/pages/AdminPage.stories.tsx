import type {Meta, StoryObj} from '@storybook/react-vite';

import {AdminPage} from './AdminPage.js';

/**
 * Stories for AdminPage (#1128 tranche 4 backfill): the admin
 * section landing page (#842) supplies the section data and the
 * admin nav to the @eciperay/client AdminPage view. In
 * production it sits behind AdminGuard; the story renders the
 * landing itself, which needs no providers beyond the preview's
 * i18n stack.
 */
const meta: Meta<typeof AdminPage> = {
  title: 'Hosts/Web/Pages/AdminPage',
  component: AdminPage,
};

export default meta;
type Story = StoryObj<typeof AdminPage>;

export const Sections: Story = {};
