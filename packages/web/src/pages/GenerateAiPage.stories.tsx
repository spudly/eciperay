import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

import {GenerateAiPage} from './GenerateAiPage.js';

/**
 * Stories for GenerateAiPage (#1128 tranche 4 backfill): the
 * /add/ai page wires AiSessionHost to the create-AI endpoints
 * with the Generate copy. The providers carry a noop analytics
 * client and an inert Supabase stand-in settled signed-in via
 * initialSession, so no story performs network work and the
 * settled story is the session's opening prompt form; starting
 * a session stays covered by the page's tests.
 */
const meta: Meta<typeof GenerateAiPage> = {
  title: 'Hosts/Web/Pages/GenerateAiPage',
  component: GenerateAiPage,
};

export default meta;
type Story = StoryObj<typeof GenerateAiPage>;

const storyAnalytics = createAnalytics(
  createNoopAnalyticsAdapter(),
  'web',
);

const storySupabase = {
  auth: {
    getSession: () =>
      new Promise(() => {
        // Never resolves: the story's state comes from initialSession.
      }),
    onAuthStateChange: () => ({
      data: {
        subscription: {
          unsubscribe: () => {
            // Inert: the fake subscription has nothing to tear down.
          },
        },
      },
    }),
  },
} as unknown as SupabaseClient;

const storySession = {
  access_token: 'story-access-token',
  refresh_token: 'story-refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
  user: {id: 'user-1'},
} as unknown as Session;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const PromptForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AnalyticsProvider analytics={storyAnalytics}>
        <AuthProvider
          supabase={storySupabase}
          initialSession={storySession}
        >
          <MemoryRouter initialEntries={['/add/ai']}>
            <GenerateAiPage />
          </MemoryRouter>
        </AuthProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
