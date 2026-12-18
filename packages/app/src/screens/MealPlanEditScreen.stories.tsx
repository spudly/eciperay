import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {MealPlanEditScreen} from './MealPlanEditScreen';

/**
 * Stories for MealPlanEditScreen (#1128 tranche 6 backfill):
 * the meal plan edit screen wires the design system's
 * MealPlanFormPage (details-only since #646) to the meal plan
 * endpoints through the shared edit-form hook. The story passes
 * no plan id, so the screen is in create mode: the plan query
 * stays disabled and the settled story is the empty plan form
 * at rest; editing a loaded plan stays covered by the screen's
 * tests. The navigation prop is an inert stand-in: navigation
 * only follows a successful save.
 */
const meta: Meta<typeof MealPlanEditScreen> = {
  title: 'Hosts/Native/MealPlanEditScreen',
  component: MealPlanEditScreen,
};

export default meta;
type Story = StoryObj<typeof MealPlanEditScreen>;

type ScreenProps = ComponentProps<typeof MealPlanEditScreen>;

const storyRoute = {
  key: 'MealPlanEdit-story',
  name: 'MealPlanEdit',
  params: {},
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
  replace: () => {
    // Inert: the story has no stack to replace into.
  },
} as unknown as ScreenProps['navigation'];

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const CreateForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MealPlanEditScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
