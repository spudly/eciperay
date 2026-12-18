import {
  AuthProvider,
  FeedbackPreferenceProvider,
} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';

import {ConsentPreferencesHost} from './ConsentPreferencesHost.js';

/**
 * Stories for ConsentPreferencesHost (#1128 tranche 4
 * backfill): the host keeps the analytics-consent record and
 * its side effects and renders the @eciperay/client
 * ConsentPreferencesPage with the current choice. The Supabase
 * client is an inert stand-in settled signed-out via
 * initialSession, so no story performs network work; the
 * stored choice is read from browser storage after mount, so
 * the story opens on the undecided state a new visitor sees.
 * Accept / decline / withdraw stay covered by the host's tests.
 */
const meta: Meta<typeof ConsentPreferencesHost> = {
  title: 'Hosts/Web/Pages/ConsentPreferencesHost',
  component: ConsentPreferencesHost,
};

export default meta;
type Story = StoryObj<typeof ConsentPreferencesHost>;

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

export const Undecided: Story = {
  render: () => (
    <AuthProvider
      supabase={storySupabase}
      initialSession={null}
    >
      <FeedbackPreferenceProvider initialEnabled={false}>
        <ConsentPreferencesHost />
      </FeedbackPreferenceProvider>
    </AuthProvider>
  ),
};
