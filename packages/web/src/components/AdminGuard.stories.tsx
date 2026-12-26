import {AuthProvider} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {Text} from '@spudly/ui/widgets/data/Text';

import {AdminGuard} from './AdminGuard.js';

/**
 * Stories for AdminGuard (#1128 tranche 3 backfill): the admin
 * route guard (#621) reads isAdmin from GET /auth/me — the server
 * is the source of truth — and redirects non-admins to /recipes.
 * Storybook has no API server, so the profile load fails and the
 * settled story shows the guard's error surface (the DS
 * RouteErrorPage, #650); the admin / non-admin branches are
 * covered by AdminGuard's MSW-backed tests.
 */
const meta: Meta<typeof AdminGuard> = {
  title: 'Hosts/Web/AdminGuard',
  component: AdminGuard,
};

export default meta;
type Story = StoryObj<typeof AdminGuard>;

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

export const ProfileLoadError: Story = {
  render: () => (
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider
        supabase={storySupabase}
        initialSession={storySession}
      >
        <MemoryRouter initialEntries={['/tags']}>
          <Routes>
            <Route element={<AdminGuard />}>
              <Route
                path="/tags"
                element={<Text>Tags admin page</Text>}
              />
            </Route>
            <Route
              path="/recipes"
              element={<Text>Recipes page</Text>}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  ),
};
