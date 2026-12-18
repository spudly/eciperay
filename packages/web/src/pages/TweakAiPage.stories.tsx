import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {TweakAiPage} from './TweakAiPage.js';

/**
 * Stories for TweakAiPage (#1128 tranche 8 backfill): the tweak-AI page wires AiSessionHost to the tweak endpoints for the routed recipe id; the settled story is the session's opening prompt form, and starting a session stays covered by the page's tests.
 * The providers carry a noop analytics client and an inert
 * Supabase stand-in settled signed-in via initialSession, so no
 * story performs network work; under a never-retrying query
 * client the page's queries fail quietly against the absent API
 * server and settle empty, and populated rendering stays
 * covered by the page's tests.
 */
const meta: Meta<typeof TweakAiPage> = {
  title: 'Hosts/Web/Pages/TweakAiPage',
  component: TweakAiPage,
};

export default meta;
type Story = StoryObj<typeof TweakAiPage>;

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
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const PromptForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AnalyticsProvider analytics={storyAnalytics}>
        <AuthProvider
          supabase={storySupabase}
          initialSession={storySession}
        >
          <MemoryRouter initialEntries={['/recipes/recipe-1/tweak-ai']}>
            <Routes>
              <Route
                path="/recipes/:recipeId/tweak-ai"
                element={<TweakAiPage />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
