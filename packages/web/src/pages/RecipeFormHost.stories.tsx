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

import {RecipeFormHost} from './RecipeFormHost.js';

/**
 * Stories for RecipeFormHost (#1128 tranche 8 backfill): the
 * web-side host for the design system's RecipeFormPage owns
 * the form state, the tags query, and the image processing.
 * The story starts from the empty initial state under a
 * never-retrying query client, with the providers carrying a
 * noop analytics client and an inert Supabase stand-in settled
 * signed-in via initialSession, so the tags query fails
 * quietly against the absent API server and the settled story
 * is the blank form; the filled and editing states stay
 * covered by the host's tests.
 */
const meta: Meta<typeof RecipeFormHost> = {
  title: 'Hosts/Web/Pages/RecipeFormHost',
  component: RecipeFormHost,
};

export default meta;
type Story = StoryObj<typeof RecipeFormHost>;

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
        <SupabaseClientProvider client={storySupabase}>
          <AuthProvider
            supabase={storySupabase}
            initialSession={storySession}
          >
            <RecipeFormHost
              initial={{
                title: '',
                servings: 4,
                ingredients: [],
                instructions: [],
                tagIds: [],
              }}
              submitLabel="Save recipe"
              onSubmit={() => Promise.resolve()}
            />
          </AuthProvider>
        </SupabaseClientProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
