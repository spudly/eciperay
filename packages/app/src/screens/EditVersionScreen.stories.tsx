import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {EditVersionScreen} from './EditVersionScreen';

/**
 * Stories for EditVersionScreen (#1128 tranche 6 backfill): the
 * edit-version screen loads the version (and its parent) from
 * the API and feeds it to the RecipeForm host inside the design
 * system's EditVersionPage. Storybook has no API server, so the
 * version never loads and the screen's settled state is its
 * loading gate, which renders nothing until the version
 * resolves; the loaded form stays covered by the screen's
 * tests. The navigation prop is an inert stand-in: nothing in
 * the loading state navigates.
 */
const meta: Meta<typeof EditVersionScreen> = {
  title: 'Hosts/Native/EditVersionScreen',
  component: EditVersionScreen,
};

export default meta;
type Story = StoryObj<typeof EditVersionScreen>;

type ScreenProps = ComponentProps<typeof EditVersionScreen>;

const storyRoute = {
  key: 'EditVersion-story',
  name: 'EditVersion',
  params: {recipeId: 'recipe-1', versionId: 'version-1'},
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
      <EditVersionScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
