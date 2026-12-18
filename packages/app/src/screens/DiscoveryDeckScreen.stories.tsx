import {AuthProvider} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {DiscoveryDeckScreen} from './DiscoveryDeckScreen';

/**
 * Stories for DiscoveryDeckScreen (#1128 tranche 5 backfill):
 * the discovery deck screen owns the ranked feed query and the
 * dwell/signal behavior, rendering the host's
 * DiscoveryDeckView. The story's auth provider carries an
 * inert Supabase stand-in settled signed-out via
 * initialSession, so the feed query stays disabled (it runs
 * only for a session) and the settled story is the deck's
 * empty state; the signed-in deck stays covered by the
 * screen's tests. The navigation prop is an inert stand-in:
 * only the deck's own close intent navigates, through the
 * screen's goBack.
 */
const meta: Meta<typeof DiscoveryDeckScreen> = {
  title: 'Hosts/Native/DiscoveryDeckScreen',
  component: DiscoveryDeckScreen,
};

export default meta;
type Story = StoryObj<typeof DiscoveryDeckScreen>;

type ScreenProps = ComponentProps<typeof DiscoveryDeckScreen>;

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

const storyRoute = {
  key: 'DiscoveryDeck-story',
  name: 'DiscoveryDeck',
  params: undefined,
} as unknown as ScreenProps['route'];

const storyNavigation = {
  goBack: () => {
    // Inert: the story has no stack to leave.
  },
  navigate: () => {
    // Inert: the story has no stack to navigate.
  },
  setOptions: () => {
    // Inert: the story has no header to configure.
  },
} as unknown as ScreenProps['navigation'];

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const SignedOut: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AuthProvider
        supabase={storySupabase}
        initialSession={null}
      >
        <DiscoveryDeckScreen
          route={storyRoute}
          navigation={storyNavigation}
        />
      </AuthProvider>
    </QueryClientProvider>
  ),
};
