import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {MealPlanDetailScreen} from './MealPlanDetailScreen';

/**
 * Stories for MealPlanDetailScreen (#1128 tranche 6 backfill):
 * the meal plan detail screen loads the plan from the API and
 * feeds it to the MealPlanDetailView host. Storybook has no API
 * server, so the plan never loads and the settled story is the
 * design system's MealPlanDetailPage loading state, which the
 * screen holds until the plan resolves; the loaded plan stays
 * covered by the screen's tests.
 */
const meta: Meta<typeof MealPlanDetailScreen> = {
  title: 'Hosts/Native/MealPlanDetailScreen',
  component: MealPlanDetailScreen,
};

export default meta;
type Story = StoryObj<typeof MealPlanDetailScreen>;

type ScreenProps = ComponentProps<typeof MealPlanDetailScreen>;

const storyRoute = {
  key: 'MealPlanDetail-story',
  name: 'MealPlanDetail',
  params: {planId: 'plan-1'},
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
      <MealPlanDetailScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
