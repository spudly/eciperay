import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';

import {FeedbackForm} from './FeedbackForm.js';

/**
 * Stories for FeedbackForm (#1128 tranche 3 backfill): the web
 * host for the DS FeedbackPage — the analytics submission, the
 * session-derived reply-email prefill, and validation stay
 * web-side. The providers carry a noop analytics client and an
 * inert Supabase stand-in settled signed-out via initialSession,
 * so no story performs network, storage, or reporting work; a
 * submit in a story only exercises the form's local state.
 */
const meta: Meta<typeof FeedbackForm> = {
  title: 'Hosts/Web/FeedbackForm',
  component: FeedbackForm,
};

export default meta;
type Story = StoryObj<typeof FeedbackForm>;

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

const renderForm = (withCancel: boolean) => (
  <AnalyticsProvider analytics={storyAnalytics}>
    <AuthProvider
      supabase={storySupabase}
      initialSession={null}
    >
      <FeedbackForm
        route="/recipes"
        {...(withCancel
          ? {
              onCancel: () => {
                // Story-only: the host closes the feedback panel.
              },
            }
          : {})}
      />
    </AuthProvider>
  </AnalyticsProvider>
);

export const SignedOutForm: Story = {
  render: () => renderForm(false),
};

export const WithCancel: Story = {
  render: () => renderForm(true),
};
