import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
  FeedbackPreferenceProvider,
  SupabaseClientProvider,
} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

import {HomeEntry} from './HomeEntry.js';

/**
 * Stories for HomeEntry (#1128 tranche 4 backfill): the `/`
 * entry (#832) picks the UnifiedLandingPage variant from the
 * auth state and renders it inside the one AppShell. The
 * providers carry a noop analytics client and an inert
 * Supabase stand-in settled signed-out via initialSession, so
 * the settled story is the guest landing and no story performs
 * network work (the landing's recipe rail queries fail quietly
 * against the absent API server); the signed-in variant is
 * covered by the entry's tests.
 */
const meta: Meta<typeof HomeEntry> = {
  title: 'Hosts/Web/Pages/HomeEntry',
  component: HomeEntry,
};

export default meta;
type Story = StoryObj<typeof HomeEntry>;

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

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const Guest: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AnalyticsProvider analytics={storyAnalytics}>
        <SupabaseClientProvider client={storySupabase}>
          <AuthProvider
            supabase={storySupabase}
            initialSession={null}
          >
            <FeedbackPreferenceProvider initialEnabled={false}>
              <MemoryRouter initialEntries={['/']}>
                <HomeEntry />
              </MemoryRouter>
            </FeedbackPreferenceProvider>
          </AuthProvider>
        </SupabaseClientProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
