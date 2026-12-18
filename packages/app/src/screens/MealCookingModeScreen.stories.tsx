import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {MealCookingModeScreen} from './MealCookingModeScreen';

/**
 * Stories for MealCookingModeScreen (#1128 tranche 6 backfill):
 * the meal cooking-mode screen loads the meal and its cook plan
 * from the API and feeds the steps to the design system's
 * MealCookingModePage. Storybook has no API server, so under a
 * never-retrying query client both queries fail quietly and the
 * settled story is the page's error state; the loaded steps
 * stay covered by the screen's tests. The navigation prop is an
 * inert stand-in: only the error state's Done action navigates.
 */
const meta: Meta<typeof MealCookingModeScreen> = {
  title: 'Hosts/Native/MealCookingModeScreen',
  component: MealCookingModeScreen,
};

export default meta;
type Story = StoryObj<typeof MealCookingModeScreen>;

type ScreenProps = ComponentProps<typeof MealCookingModeScreen>;

const storyRoute = {
  key: 'MealCookingMode-story',
  name: 'MealCookingMode',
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

export const LoadFailed: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MealCookingModeScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
