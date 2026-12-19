import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {TagsPage} from './TagsPage.js';

/**
 * Stories for TagsPage (#1128 tranche 8 backfill): the admin
 * tags page feeds its list from the tags query and renders the
 * create form at rest. Under a never-retrying query client the
 * query fails quietly against the absent API server and the
 * settled story is the empty list with the form; tag creation
 * and editing stay covered by the page's tests.
 */
const meta: Meta<typeof TagsPage> = {
  title: 'Hosts/Web/Pages/TagsPage',
  component: TagsPage,
};

export default meta;
type Story = StoryObj<typeof TagsPage>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <TagsPage />
    </QueryClientProvider>
  ),
};
