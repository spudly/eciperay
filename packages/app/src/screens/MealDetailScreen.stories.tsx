import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {MealDetailScreen} from './MealDetailScreen';

/**
 * Stories for MealDetailScreen (#1128 tranche 6 backfill): the
 * meal detail screen loads the meal from the API and maps its
 * members and ingredients to the design system's
 * MealDetailPage. Storybook has no API server, so the meal
 * never loads and the settled story is the page's loading
 * state, which the screen holds until the meal resolves; the
 * loaded detail stays covered by the screen's tests.
 */
const meta: Meta<typeof MealDetailScreen> = {
  title: 'Hosts/Native/MealDetailScreen',
  component: MealDetailScreen,
};

export default meta;
type Story = StoryObj<typeof MealDetailScreen>;

type ScreenProps = ComponentProps<typeof MealDetailScreen>;

const storyRoute = {
  key: 'MealDetail-story',
  name: 'MealDetail',
  params: {mealId: 'meal-1'},
} as unknown as ScreenProps['route'];

const storyNavigation = {
  goBack: () => {
    // Inert: the story has no stack to leave.
  },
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

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MealDetailScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
