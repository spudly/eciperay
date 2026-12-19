import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {ManualEntryScreen} from './ManualEntryScreen';

/**
 * Stories for ManualEntryScreen (#1128 tranche 6 backfill): the
 * manual-entry screen renders the RecipeForm host with an empty
 * recipe input inside the design system's ManualEntryPage and
 * creates the recipe on submit. The form performs no network
 * work until it is submitted, so the settled story is the empty
 * create form at rest; creating stays covered by the screen's
 * tests. The navigation prop is an inert stand-in: navigation
 * only follows a successful create. The preview carries no auth
 * provider, so the auth context settles signed-out, which the
 * form only consults on submit.
 */
const meta: Meta<typeof ManualEntryScreen> = {
  title: 'Hosts/Native/ManualEntryScreen',
  component: ManualEntryScreen,
};

export default meta;
type Story = StoryObj<typeof ManualEntryScreen>;

type ScreenProps = ComponentProps<typeof ManualEntryScreen>;

const storyRoute = {
  key: 'ManualEntry-story',
  name: 'ManualEntry',
  params: undefined,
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

export const CreateForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <ManualEntryScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
