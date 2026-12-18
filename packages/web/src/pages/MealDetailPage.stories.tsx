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

import {MealDetailPage} from './MealDetailPage.js';

/**
 * Stories for MealDetailPage (#1128 tranche 7 backfill): the meal detail page feeds its view from the meal query for the routed meal id.
 * The providers carry a noop analytics client and an inert
 * Supabase stand-in settled signed-in via initialSession, so no
 * story performs network work; under a never-retrying query
 * client the page's queries fail quietly against the absent API
 * server and settle empty, and populated rendering stays
 * covered by the page's tests.
 */
const meta: Meta<typeof MealDetailPage> = {
  title: 'Hosts/Web/Pages/MealDetailPage',
  component: MealDetailPage,
};

export default meta;
type Story = StoryObj<typeof MealDetailPage>;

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
          <MemoryRouter initialEntries={['/meals/meal-1']}>
            <Routes>
              <Route
                path="/meals/:mealId"
                element={<MealDetailPage />}
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
