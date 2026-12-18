import {AuthProvider} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {AdminUsersHost} from './AdminUsersHost.js';

/**
 * Stories for AdminUsersHost (#1128 tranche 4 backfill): the
 * host feeds the @eciperay/client AdminUsersPage the user list
 * from the admin API and wires its role-toggle and delete
 * callbacks. Storybook has no API server, so the users query
 * fails and the settled story shows the page's load-failed
 * surface with its retry action; the populated list, toggles,
 * and deletion are covered by the host's MSW-backed tests. The
 * Supabase client is an inert stand-in settled signed-in via
 * initialSession, so no story performs network work.
 */
const meta: Meta<typeof AdminUsersHost> = {
  title: 'Hosts/Web/Pages/AdminUsersHost',
  component: AdminUsersHost,
};

export default meta;
type Story = StoryObj<typeof AdminUsersHost>;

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

export const LoadFailed: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AuthProvider
        supabase={storySupabase}
        initialSession={storySession}
      >
        <AdminUsersHost />
      </AuthProvider>
    </QueryClientProvider>
  ),
};
