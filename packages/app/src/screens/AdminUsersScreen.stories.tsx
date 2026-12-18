import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {AdminUsersScreen} from './AdminUsersScreen';

/**
 * Stories for AdminUsersScreen (#1128 tranche 5 backfill): the
 * admin users screen feeds the design system's AdminUsersPage
 * from the admin endpoints under react-query. Storybook has no
 * API server, so under a never-retrying query client the users
 * query fails quietly and the settled story is the page's
 * load-failed state with its retry; the populated list and the
 * role/delete wiring stay covered by the screen's tests.
 */
const meta: Meta<typeof AdminUsersScreen> = {
  title: 'Hosts/Native/AdminUsersScreen',
  component: AdminUsersScreen,
};

export default meta;
type Story = StoryObj<typeof AdminUsersScreen>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const LoadFailed: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AdminUsersScreen />
    </QueryClientProvider>
  ),
};
