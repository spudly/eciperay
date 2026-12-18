import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {ImportReviewScreen} from './ImportReviewScreen';

/**
 * Stories for ImportReviewScreen (#1128 tranche 6 backfill):
 * the import-review screen loads the imported recipe from the
 * API and feeds its preview to the design system's
 * ImportReviewPage. Storybook has no API server, so the recipe
 * never loads and the screen's settled state is its loading
 * gate, which renders nothing until the recipe resolves; the
 * loaded review stays covered by the screen's tests. The
 * navigation prop is an inert stand-in: nothing in the loading
 * state navigates.
 */
const meta: Meta<typeof ImportReviewScreen> = {
  title: 'Hosts/Native/ImportReviewScreen',
  component: ImportReviewScreen,
};

export default meta;
type Story = StoryObj<typeof ImportReviewScreen>;

type ScreenProps = ComponentProps<typeof ImportReviewScreen>;

const storyRoute = {
  key: 'ImportReview-story',
  name: 'ImportReview',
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
  dispatch: () => {
    // Inert: the story has no stack to reset.
  },
  getState: () => ({routes: []}),
  getParent: () => undefined,
} as unknown as ScreenProps['navigation'];

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <ImportReviewScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
