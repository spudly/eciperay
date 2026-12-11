import type {Meta, StoryObj} from '@storybook/react-vite';

import {
  adminUsersFixture,
  adminUsersNavFixture,
} from './adminUsersFixtures.js';
import {AdminUsersPage} from './AdminUsersPage.js';
import {eciperayFooterFixture} from './adminDataQualityFixtures.js';

/**
 * Stories for the hosted AdminUsersPage (#978, DS #1136): they run
 * in the web host's Storybook (#991), which globs @eciperay/client
 * stories since #1033.
 */
const meta: Meta<typeof AdminUsersPage> = {
  title: 'Pages/AdminUsersPage',
  component: AdminUsersPage,
};

export default meta;
type Story = StoryObj<typeof AdminUsersPage>;

export const Default: Story = {
  render: () => (
    <AdminUsersPage
      footer={eciperayFooterFixture}
      adminNav={adminUsersNavFixture}
      users={adminUsersFixture}
      onToggleRole={() => { /* noop */ }}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <AdminUsersPage
      footer={eciperayFooterFixture}
      adminNav={adminUsersNavFixture}
      users={[]}
      loading
      onToggleRole={() => { /* noop */ }}
    />
  ),
};

export const LoadFailed: Story = {
  render: () => (
    <AdminUsersPage
      footer={eciperayFooterFixture}
      adminNav={adminUsersNavFixture}
      users={[]}
      loadFailed
      onRetry={() => { /* noop */ }}
      onToggleRole={() => { /* noop */ }}
    />
  ),
};
