import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
  SupabaseClientProvider,
} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

import {ManualEntryPage} from './ManualEntryPage.js';

/**
 * Stories for ManualEntryPage (#1128 tranche 4 backfill): the
 * /add/manual page renders RecipeFormHost inside the
 * @eciperay/client ManualEntryPage shell with an empty recipe
 * input. The providers carry a noop analytics client and an
 * inert Supabase stand-in settled signed-in via
 * initialSession, so no story performs network work; the form
 * host's tag / image queries fail quietly against the absent
 * API server, and submitting the form stays covered by the
 * page's tests.
 */
const meta: Meta<typeof ManualEntryPage> = {
  title: 'Hosts/Web/Pages/ManualEntryPage',
  component: ManualEntryPage,
};

export default meta;
type Story = StoryObj<typeof ManualEntryPage>;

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

export const EmptyForm: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AnalyticsProvider analytics={storyAnalytics}>
        <SupabaseClientProvider client={storySupabase}>
          <AuthProvider
            supabase={storySupabase}
            initialSession={storySession}
          >
            <MemoryRouter initialEntries={['/add/manual']}>
              <ManualEntryPage />
            </MemoryRouter>
          </AuthProvider>
        </SupabaseClientProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
