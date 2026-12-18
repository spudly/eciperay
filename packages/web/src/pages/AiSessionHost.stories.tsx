import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {AiSessionHost, type AiSessionFlowApi} from './AiSessionHost.js';

/**
 * Stories for AiSessionHost (#1128 tranche 4 backfill): the web
 * host for the @eciperay/client AiSessionPage keeps the AI
 * session state machine web-side and renders the page from the
 * session view-model. The story supplies an inert flow API
 * whose calls never resolve, so the settled story is the
 * session's opening prompt form and no story performs network
 * work; the planning / preview / finalize phases are covered
 * by the host's tests.
 */
const meta: Meta<typeof AiSessionHost> = {
  title: 'Hosts/Web/Pages/AiSessionHost',
  component: AiSessionHost,
};

export default meta;
type Story = StoryObj<typeof AiSessionHost>;

const neverResolves = () =>
  new Promise<never>(() => {
    // Never resolves: the story stays on the opening form.
  });

const storyApi: AiSessionFlowApi = {
  start: neverResolves,
  get: neverResolves,
  sendMessage: neverResolves,
  approvePlan: neverResolves,
  finalize: neverResolves,
  cancel: neverResolves,
};

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const PromptForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AiSessionHost
        config={{
          title: 'Generate',
          intro:
            'Describe the dish you have in mind — I’ll draft a plan for your review before the recipe comes together.',
          promptPlaceholder:
            'e.g. quick weeknight vegetarian pasta for 4, under 30 minutes',
          startLabel: 'Start planning',
          startPendingLabel: 'Planning…',
          previewTitle: 'Recipe preview',
          finalizeLabel: 'Save recipe',
          finalizePendingLabel: 'Saving…',
          phaseLabel: () => '',
        }}
        api={storyApi}
        storageKey="eciperay:storybook-ai-session"
        onEmptyCancel={() => {
          // Story-only: the host would navigate back.
        }}
        onCancelSuccess={() => {
          // Story-only: the host would navigate back.
        }}
        onFinalizeSuccess={() => {
          // Story-only: the host would navigate to the review page.
        }}
      />
    </QueryClientProvider>
  ),
};
