import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {ShoppingListScreen} from './ShoppingListScreen';

/**
 * Stories for ShoppingListScreen (#1128 tranche 7 backfill): the
 * shopping list screen feeds the client's ShoppingListPage from
 * the meal-plan shopping-list query for the routed plan id.
 * Storybook has no API server, so under a never-retrying query
 * client the query fails quietly and settles empty, and the
 * settled story is the page's empty state; populated lines and
 * check-off wiring stay covered by the screen's tests. The route
 * prop is an inert stand-in carrying only the plan id.
 */
const meta: Meta<typeof ShoppingListScreen> = {
  title: 'Hosts/Native/ShoppingListScreen',
  component: ShoppingListScreen,
};

export default meta;
type Story = StoryObj<typeof ShoppingListScreen>;

type ScreenProps = ComponentProps<typeof ShoppingListScreen>;

const storyRoute = {
  key: 'ShoppingList-story',
  name: 'ShoppingList',
  params: {planId: 'plan-1'},
} as unknown as ScreenProps['route'];

const storyNavigation = {
  navigate: () => {
    // Inert: the story has no stack to navigate.
  },
  setOptions: () => {
    // Inert: the story has no header to configure.
  },
} as unknown as ScreenProps['navigation'];

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <ShoppingListScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
