import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {TweakAiScreen} from './TweakAiScreen';

/**
 * Stories for TweakAiScreen (#1128 tranche 7 backfill): the tweak
 * screen wires the AiSessionFlow host to the tweak-AI endpoints
 * for the routed recipe id. The flow starts at rest — no session
 * is created until the viewer submits a prompt — so the settled
 * story is the session's opening prompt form; driving a session
 * end to end (which would call the API) stays covered by the
 * screen's tests. The route and navigation props are inert
 * stand-ins: nothing at rest navigates.
 */
const meta: Meta<typeof TweakAiScreen> = {
  title: 'Hosts/Native/TweakAiScreen',
  component: TweakAiScreen,
};

export default meta;
type Story = StoryObj<typeof TweakAiScreen>;

type ScreenProps = ComponentProps<typeof TweakAiScreen>;

const storyRoute = {
  key: 'TweakAi-story',
  name: 'TweakAi',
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

export const PromptForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <TweakAiScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
