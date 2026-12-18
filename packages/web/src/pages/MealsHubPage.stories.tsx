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

import {MealsHubPage} from './MealsHubPage.js';

/**
 * Stories for MealsHubPage (#1128 tranche 7 backfill): the meals hub page feeds its Plans/Meals tabs from the meals and meal-plans queries, with the tab state in the search params.
 * The providers carry a noop analytics client and an inert
 * Supabase stand-in settled signed-in via initialSession, so no
 * story performs network work; under a never-retrying query
 * client the page's queries fail quietly against the absent API
 * server and settle empty, and populated rendering stays
 * covered by the page's tests.
 */
const meta: Meta<typeof MealsHubPage> = {
  title: 'Hosts/Web/Pages/MealsHubPage',
  component: MealsHubPage,
};

export default meta;
type Story = StoryObj<typeof MealsHubPage>;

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

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AnalyticsProvider analytics={storyAnalytics}>
        <AuthProvider
          supabase={storySupabase}
          initialSession={storySession}
        >
          <MemoryRouter initialEntries={['/meals']}>
            <Routes>
              <Route
                path="/meals"
                element={<MealsHubPage />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
