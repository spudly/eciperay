import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {ResetPasswordPage} from './ResetPasswordPage.js';

/**
 * Stories for ResetPasswordPage (#1128 tranche 9 backfill):
 * the page renders the design system's reset-password form for
 * a signed-in viewer (a signed-out viewer is bounced to sign
 * in) and updates the password through the Supabase client on
 * submit. The providers carry a noop analytics client and an
 * inert Supabase stand-in settled signed-in via
 * initialSession, so no story performs network work and the
 * settled story is the form at rest; submitting, the
 * confirmation state, and the signed-out redirect stay
 * covered by the page's tests.
 */
const meta: Meta<typeof ResetPasswordPage> = {
  title: 'Hosts/Web/Pages/ResetPasswordPage',
  component: ResetPasswordPage,
};

export default meta;
type Story = StoryObj<typeof ResetPasswordPage>;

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
    updateUser: () => Promise.resolve({data: {}, error: null}),
  },
} as unknown as SupabaseClient;

const storySession = {
  access_token: 'story-access-token',
  refresh_token: 'story-refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
  user: {id: 'user-1'},
} as unknown as Session;

export const Form: Story = {
  render: () => (
    <AnalyticsProvider analytics={storyAnalytics}>
      <AuthProvider
        supabase={storySupabase}
        initialSession={storySession}
      >
        <MemoryRouter initialEntries={['/reset-password']}>
          <Routes>
            <Route
              path="/reset-password"
              element={<ResetPasswordPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </AnalyticsProvider>
  ),
};
