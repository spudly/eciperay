import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {MealEditScreen} from './MealEditScreen';

/**
 * Stories for MealEditScreen (#1128 tranche 6 backfill): the
 * meal edit screen wires the design system's MealFormPage to
 * the meal endpoints and the recipe search picker. The story
 * passes no meal id, so the screen is in create mode: the meal
 * query stays disabled and the settled story is the empty meal
 * form at rest; editing a loaded meal and the search picker
 * stay covered by the screen's tests. The navigation prop is
 * an inert stand-in: navigation only follows a successful save.
 */
const meta: Meta<typeof MealEditScreen> = {
  title: 'Hosts/Native/MealEditScreen',
  component: MealEditScreen,
};

export default meta;
type Story = StoryObj<typeof MealEditScreen>;

type ScreenProps = ComponentProps<typeof MealEditScreen>;

const storyRoute = {
  key: 'MealEdit-story',
  name: 'MealEdit',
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
      <MealEditScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
