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

import {makeRecipeDetail} from '@eciperay/client/test/fixtures/recipe';

import {RecipeDetailHost} from './RecipeDetailHost.js';

/**
 * Stories for RecipeDetailHost (#1128 tranche 8 backfill): the
 * owner recipe detail host maps the recipe and its versions to
 * the design system's RecipeDetailPage, keeping the section
 * queries and mutations host-side. The story passes the shared
 * fixture recipe with no versions and inert callbacks under a
 * never-retrying query client, with the providers carrying a
 * noop analytics client and an inert Supabase stand-in settled
 * signed-in via initialSession, so the section queries fail
 * quietly against the absent API server and the settled story
 * is the recipe's own sections; the loaded sections stay
 * covered by the host's tests.
 */
const meta: Meta<typeof RecipeDetailHost> = {
  title: 'Hosts/Web/Pages/RecipeDetailHost',
  component: RecipeDetailHost,
};

export default meta;
type Story = StoryObj<typeof RecipeDetailHost>;

const storyRecipe = makeRecipeDetail({title: 'Pasta Night'});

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

export const Recipe: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AnalyticsProvider analytics={storyAnalytics}>
        <AuthProvider
          supabase={storySupabase}
          initialSession={storySession}
        >
          <MemoryRouter initialEntries={['/recipe/recipe-1']}>
            <RecipeDetailHost
              recipe={storyRecipe}
              displayRecipe={storyRecipe}
              versions={[]}
              onSelectVersion={() => {
                // Inert: the story has no versions to select.
              }}
              currentServings={storyRecipe.servings}
              scaleFactor={1}
              onServingsChange={() => {
                // Inert: the story holds no servings state.
              }}
            />
          </MemoryRouter>
        </AuthProvider>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
