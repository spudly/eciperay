import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {
  AiSessionFlow,
  type AiSessionFlowApi,
  type AiSessionFlowConfig,
  type AiSessionState,
} from './AiSessionFlow';

/**
 * Stories for AiSessionFlow (#1128 tranche 5 backfill): the app
 * host keeps the AI session state machine and its five mutations
 * and maps the session to the @eciperay/client AiSessionPage.
 * The story's API is an inert stand-in whose start resolves a
 * planning session, so no story performs network work and the
 * settled story is the session's opening prompt form; driving a
 * session end to end stays covered by the host's tests.
 */
const meta: Meta<typeof AiSessionFlow> = {
  title: 'Hosts/Native/AiSessionFlow',
  component: AiSessionFlow,
};

export default meta;
type Story = StoryObj<typeof AiSessionFlow>;

const storyConfig: AiSessionFlowConfig = {
  title: 'Generate recipe',
  intro: 'Describe the recipe you want.',
  promptPlaceholder: 'e.g. orange chicken',
  startLabel: 'Start planning',
  startPendingLabel: 'Planning…',
  previewTitle: 'Preview',
  finalizeLabel: 'Save recipe',
  finalizePendingLabel: 'Saving…',
  phaseLabel: phase => `Phase: ${phase}`,
};

const storySession: AiSessionState = {
  id: 'session-1',
  phase: 'planning',
  messages: [
    {role: 'user', content: 'orange chicken'},
    {role: 'assistant', content: 'Plan for orange chicken'},
  ],
  proposedRecipe: null,
};

const storyApi: AiSessionFlowApi = {
  start: () => Promise.resolve({session: storySession}),
  sendMessage: () => Promise.resolve({session: storySession}),
  approvePlan: () => Promise.resolve({session: storySession}),
  finalize: () => Promise.resolve({}),
  cancel: () => Promise.resolve({}),
};

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const PromptForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AiSessionFlow
        config={storyConfig}
        api={storyApi}
        onEmptyCancel={() => {
          // Inert: the story has no navigation to leave through.
        }}
        onFinalizeSuccess={() => Promise.resolve()}
        onCancelSuccess={() => {
          // Inert: the story has no navigation to leave through.
        }}
      />
    </QueryClientProvider>
  ),
};
