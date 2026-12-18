import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {SignupPage} from './SignupPage.js';

/**
 * Stories for SignupPage (#1128 tranche 9 backfill): the page
 * renders the design system's sign-up form and registers
 * through the Supabase client on submit, showing a
 * confirmation state when no session comes back and bouncing
 * an already-signed-in viewer home. The providers carry a
 * noop analytics client and an inert Supabase stand-in settled
 * signed-out via initialSession, so no story performs network
 * work and the settled story is the form at rest; submitting,
 * the confirmation state, and the signed-in redirect stay
 * covered by the page's tests.
 */
const meta: Meta<typeof SignupPage> = {
  title: 'Hosts/Web/Pages/SignupPage',
  component: SignupPage,
};

export default meta;
type Story = StoryObj<typeof SignupPage>;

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
    signUp: () =>
      Promise.resolve({data: {session: null}, error: null}),
  },
} as unknown as SupabaseClient;

export const Form: Story = {
  render: () => (
    <AnalyticsProvider analytics={storyAnalytics}>
      <AuthProvider
        supabase={storySupabase}
        initialSession={null}
      >
        <MemoryRouter initialEntries={['/signup']}>
          <Routes>
            <Route
              path="/signup"
              element={<SignupPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </AnalyticsProvider>
  ),
};
