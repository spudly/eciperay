import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {RecipeDetailScreen} from './RecipeDetailScreen';

/**
 * Stories for RecipeDetailScreen (#1128 tranche 7 backfill): the
 * recipe detail screen feeds the RecipeDetailView host from the
 * recipe and versions queries for the routed recipe id. Storybook
 * has no API server, so under a never-retrying query client the
 * queries fail quietly and settle empty, and the settled story is
 * the detail view's loading/empty state; populated rendering and
 * the delete wiring stay covered by the screen's tests. The route
 * and navigation props are inert stand-ins: nothing at rest
 * navigates.
 */
const meta: Meta<typeof RecipeDetailScreen> = {
  title: 'Hosts/Native/RecipeDetailScreen',
  component: RecipeDetailScreen,
};

export default meta;
type Story = StoryObj<typeof RecipeDetailScreen>;

type ScreenProps = ComponentProps<typeof RecipeDetailScreen>;

const storyRoute = {
  key: 'RecipeDetail-story',
  name: 'RecipeDetail',
  params: {recipeId: 'recipe-1'},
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
      <RecipeDetailScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
