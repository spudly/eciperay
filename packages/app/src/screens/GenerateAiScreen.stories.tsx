import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {GenerateAiScreen} from './GenerateAiScreen';

/**
 * Stories for GenerateAiScreen (#1128 tranche 6 backfill): the
 * generate-AI screen wires the AiSessionFlow host to the
 * create-AI endpoints with its generate-specific copy. The flow
 * performs no network work until a prompt is submitted, so the
 * settled story is the session's opening prompt form; driving a
 * session end to end stays covered by the screen's tests. The
 * navigation prop is an inert stand-in: only cancel and
 * finalize-success navigate, and neither fires at rest.
 */
const meta: Meta<typeof GenerateAiScreen> = {
  title: 'Hosts/Native/GenerateAiScreen',
  component: GenerateAiScreen,
};

export default meta;
type Story = StoryObj<typeof GenerateAiScreen>;

type ScreenProps = ComponentProps<typeof GenerateAiScreen>;

const storyRoute = {
  key: 'GenerateAi-story',
  name: 'GenerateAi',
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
} as unknown as ScreenProps['navigation'];

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const PromptForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <GenerateAiScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
