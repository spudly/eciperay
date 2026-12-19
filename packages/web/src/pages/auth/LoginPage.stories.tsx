import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {LoginPage} from './LoginPage.js';

/**
 * Stories for LoginPage (#1128 tranche 9 backfill): the page
 * renders the design system's sign-in form and signs in through
 * the Supabase client on submit, bouncing an already-signed-in
 * viewer home. The providers carry a noop analytics client and
 * an inert Supabase stand-in settled signed-out via
 * initialSession, so no story performs network work and the
 * settled story is the form at rest; submitting, the error
 * states, and the signed-in redirect stay covered by the
 * page's tests.
 */
const meta: Meta<typeof LoginPage> = {
  title: 'Hosts/Web/Pages/LoginPage',
  component: LoginPage,
};

export default meta;
type Story = StoryObj<typeof LoginPage>;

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
    signInWithPassword: () =>
      Promise.resolve({data: {}, error: null}),
  },
} as unknown as SupabaseClient;

export const Form: Story = {
  render: () => (
    <AnalyticsProvider analytics={storyAnalytics}>
      <AuthProvider
        supabase={storySupabase}
        initialSession={null}
      >
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route
              path="/login"
              element={<LoginPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </AnalyticsProvider>
  ),
};
