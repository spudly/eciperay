import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {ProfileScreen} from './ProfileScreen';

/**
 * Stories for ProfileScreen (#1128 tranche 7 backfill): the
 * profile screen feeds the design system's ProfilePage from the
 * current-user and author-display queries and the auth session.
 * The Storybook preview carries no auth provider, so the auth
 * context settles signed-out, and Storybook has no API server, so
 * under a never-retrying query client both queries fail quietly
 * and settle empty; the settled story is the profile page's
 * signed-out/empty state, and saving stays covered by the
 * screen's tests.
 */
const meta: Meta<typeof ProfileScreen> = {
  title: 'Hosts/Native/ProfileScreen',
  component: ProfileScreen,
};

export default meta;
type Story = StoryObj<typeof ProfileScreen>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <ProfileScreen />
    </QueryClientProvider>
  ),
};
