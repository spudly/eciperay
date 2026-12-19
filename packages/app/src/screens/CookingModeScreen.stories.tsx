import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {CookingModeScreen} from './CookingModeScreen';

/**
 * Stories for CookingModeScreen (#1128 tranche 5 backfill):
 * the cooking mode screen loads the recipe from the API and
 * feeds its steps and scaled ingredients to the design
 * system's CookingModePage. Storybook has no API server, so
 * the recipe never loads and the settled story is the page's
 * loading skeleton (#667) — the screen holds the whole cooking
 * view on it until the recipe resolves; the loaded steps stay
 * covered by the screen's tests. The navigation prop is an
 * inert stand-in: nothing in the loading state navigates.
 */
const meta: Meta<typeof CookingModeScreen> = {
  title: 'Hosts/Native/CookingModeScreen',
  component: CookingModeScreen,
};

export default meta;
type Story = StoryObj<typeof CookingModeScreen>;

type ScreenProps = ComponentProps<typeof CookingModeScreen>;

const storyRoute = {
  key: 'CookingMode-story',
  name: 'CookingMode',
  params: {recipeId: 'recipe-1'},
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
      <CookingModeScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
