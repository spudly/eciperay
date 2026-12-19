import {AuthProvider} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-native';

import {RootNavigator} from './RootNavigator';

/**
 * Stories for RootNavigator (#1128 tranche 5 backfill): the
 * root navigator owns the app's navigation container and picks
 * the Auth or Main stack from the auth state. The story's auth
 * provider carries an inert Supabase stand-in settled
 * signed-out via initialSession, so no story performs network
 * work and the settled story is the signed-out Auth stack; the
 * signed-in stack stays covered by the navigator's composition
 * in the app.
 */
const meta: Meta<typeof RootNavigator> = {
  title: 'Hosts/Native/RootNavigator',
  component: RootNavigator,
};

export default meta;
type Story = StoryObj<typeof RootNavigator>;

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

export const SignedOut: Story = {
  render: () => (
    <AuthProvider
      supabase={storySupabase}
      initialSession={null}
    >
      <RootNavigator />
    </AuthProvider>
  ),
};
