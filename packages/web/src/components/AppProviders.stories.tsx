import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  useAnalytics,
} from '@eciperay/client';
import {Text} from '@spudly/ui/widgets/data/Text';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient} from '@tanstack/react-query';
import type {FC} from 'react';

import {createI18n} from '../i18n/i18n.js';

import {AppProviders} from './AppProviders.js';

/**
 * Stories for AppProviders (#1128 tranche 3 backfill): the web
 * app's provider stack (#984) composed from story-supplied
 * instances — a noop analytics client and an inert Supabase
 * stand-in whose session lookup never resolves, with the session
 * passed up front via initialSession — so no story performs
 * network, storage, or reporting work. The probe reads the
 * analytics client back through useAnalytics.
 */
const meta: Meta<typeof AppProviders> = {
  title: 'Hosts/Web/AppProviders',
  component: AppProviders,
};

export default meta;
type Story = StoryObj<typeof AppProviders>;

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

const AnalyticsProbe: FC = () => {
  const analytics = useAnalytics();
  return (
    <Text>
      {analytics === storyAnalytics
        ? 'Analytics client provided by AppProviders'
        : 'Analytics client missing'}
    </Text>
  );
};

export const SignedOut: Story = {
  render: () => (
    <AppProviders
      analytics={storyAnalytics}
      i18n={createI18n('en-US')}
      queryClient={new QueryClient()}
      supabase={storySupabase}
      initialSession={null}
    >
      <AnalyticsProbe />
    </AppProviders>
  ),
};
