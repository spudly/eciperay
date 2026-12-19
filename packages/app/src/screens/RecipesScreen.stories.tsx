import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {RecipesScreen} from './RecipesScreen';

/**
 * Stories for RecipesScreen (#1128 tranche 7 backfill): the
 * recipes screen drives the unified browse page's three infinite
 * queries (own recipes, shared-with-me, public discovery) from
 * the shared filter state. The Storybook preview carries no auth
 * provider, so the auth context settles signed-out, and Storybook
 * has no API server, so under a never-retrying query client the
 * queries fail quietly and settle empty; the settled story is the
 * browse page's empty state, and populated sections stay covered
 * by the screen's tests.
 */
const meta: Meta<typeof RecipesScreen> = {
  title: 'Hosts/Native/RecipesScreen',
  component: RecipesScreen,
};

export default meta;
type Story = StoryObj<typeof RecipesScreen>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <RecipesScreen />
    </QueryClientProvider>
  ),
};
