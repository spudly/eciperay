import {Text} from '@spudly/ui/widgets/data/Text';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import type {FC} from 'react';

import {AuthProvider, useAuth} from './AuthProvider.js';

/**
 * Stories for AuthProvider (#1128 tranche 2 backfill): the provider
 * tracks the Supabase auth session and hands it to descendants through
 * useAuth. The Supabase client here is an inert stand-in whose session
 * lookup never resolves and whose auth listener never fires, so the
 * settled stories pass their session up front via initialSession
 * (#984). They run in the web host's Storybook, which globs
 * @eciperay/client stories since #1033.
 */
const meta: Meta<typeof AuthProvider> = {
  title: 'Providers/AuthProvider',
  component: AuthProvider,
};

export default meta;
type Story = StoryObj<typeof AuthProvider>;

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
  user: {id: 'user-1'},
} as unknown as Session;

const AuthProbe: FC = () => {
  const {session, isLoading} = useAuth();
  if (isLoading) {
    return <Text>Loading session…</Text>;
  }
  return (
    <Text>
      {session ? `Signed in as ${session.user.id}` : 'Signed out'}
    </Text>
  );
};

export const SignedOut: Story = {
  render: () => (
    <AuthProvider supabase={storySupabase} initialSession={null}>
      <AuthProbe />
    </AuthProvider>
  ),
};

export const SignedIn: Story = {
  render: () => (
    <AuthProvider supabase={storySupabase} initialSession={storySession}>
      <AuthProbe />
    </AuthProvider>
  ),
};

export const Loading: Story = {
  render: () => (
    <AuthProvider supabase={storySupabase}>
      <AuthProbe />
    </AuthProvider>
  ),
};
