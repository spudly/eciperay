import {
  AuthProvider,
  FeedbackPreferenceProvider,
} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

import {RecipesRoute} from './RecipesRoute.js';

/**
 * Stories for RecipesRoute (#1128 tranche 3 backfill): the ONE
 * unified browse route (#622) — every viewer gets the same host
 * RecipesPage inside the same AppShell at /recipes, the page
 * branching on auth. The story settles signed-out via
 * initialSession on an inert Supabase stand-in, so the shell and
 * page render their public states; the page's data sections
 * settle into their loading/empty states with no API server.
 * While auth resolves the route renders nothing (#667) — that
 * branch is covered by the Loading story's blank render.
 */
const meta: Meta<typeof RecipesRoute> = {
  title: 'Hosts/Web/RecipesRoute',
  component: RecipesRoute,
};

export default meta;
type Story = StoryObj<typeof RecipesRoute>;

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

const renderRoute = (settled: boolean) => (
  <QueryClientProvider client={new QueryClient()}>
    <AuthProvider
      supabase={storySupabase}
      {...(settled ? {initialSession: null} : {})}
    >
      <FeedbackPreferenceProvider initialEnabled={false}>
        <MemoryRouter initialEntries={['/recipes']}>
          <RecipesRoute />
        </MemoryRouter>
      </FeedbackPreferenceProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export const SignedOut: Story = {
  render: () => renderRoute(true),
};

export const Loading: Story = {
  render: () => renderRoute(false),
};
