import {
  AuthProvider,
  FeedbackPreferenceProvider,
} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';
import {Text} from '@spudly/ui/widgets/data/Text';

import {AppShell} from './AppShell.js';

/**
 * Stories for AppShell (#1128 tranche 3 backfill): the ONE app
 * shell (#451) — the DS AppShellPage renders the chrome and the
 * host supplies content and routing. The stories mount the
 * signed-out shell (public nav + Sign in action, no /auth/me
 * query) with an inert Supabase stand-in settled via
 * initialSession, so no story performs network work; the
 * signed-in shell's admin/profile states are covered by
 * AppShell's tests.
 */
const meta: Meta<typeof AppShell> = {
  title: 'Hosts/Web/AppShell',
  component: AppShell,
};

export default meta;
type Story = StoryObj<typeof AppShell>;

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

const renderShell = (initialSession: Session | null, path: string) => (
  <QueryClientProvider client={new QueryClient()}>
    <AuthProvider
      supabase={storySupabase}
      initialSession={initialSession}
    >
      <FeedbackPreferenceProvider initialEnabled={false}>
        <MemoryRouter initialEntries={[path]}>
          <AppShell>
            <Text>Page content inside the shell</Text>
          </AppShell>
        </MemoryRouter>
      </FeedbackPreferenceProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export const SignedOut: Story = {
  render: () => renderShell(null, '/recipes'),
};

export const SignedIn: Story = {
  render: () => renderShell(storySession, '/recipes'),
};
