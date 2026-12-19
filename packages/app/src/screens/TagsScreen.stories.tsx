import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {TagsScreen} from './TagsScreen';

/**
 * Stories for TagsScreen (#1128 tranche 7 backfill): the tags
 * screen feeds the client's TagsPage from the tags query and
 * wires its create/edit/delete mutations. Storybook has no API
 * server, so under a never-retrying query client the query fails
 * quietly and settles empty, and the settled story is the page's
 * empty state with the create form at rest; populated rows and
 * the mutation wiring stay covered by the screen's tests.
 */
const meta: Meta<typeof TagsScreen> = {
  title: 'Hosts/Native/TagsScreen',
  component: TagsScreen,
};

export default meta;
type Story = StoryObj<typeof TagsScreen>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <TagsScreen />
    </QueryClientProvider>
  ),
};
