import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {MealsHubScreen} from './MealsHubScreen';

/**
 * Stories for MealsHubScreen (#1128 tranche 6 backfill): the
 * meals hub screen feeds the design system's MealsHubPage from
 * the meals and meal-plans queries, opening on the Plans tab.
 * Storybook has no API server, so under a never-retrying query
 * client both queries fail quietly and settle empty, and the
 * settled story is the hub's empty state; populated lists and
 * the delete wiring stay covered by the screen's tests.
 */
const meta: Meta<typeof MealsHubScreen> = {
  title: 'Hosts/Native/MealsHubScreen',
  component: MealsHubScreen,
};

export default meta;
type Story = StoryObj<typeof MealsHubScreen>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MealsHubScreen />
    </QueryClientProvider>
  ),
};
