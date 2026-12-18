import {SupabaseClientProvider} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {ForgotPasswordPage} from './ForgotPasswordPage.js';

/**
 * Stories for ForgotPasswordPage (#1128 tranche 8 backfill):
 * the page renders the design system's forgot-password form
 * and sends the reset email through the Supabase client on
 * submit. The provider carries an inert Supabase stand-in, so
 * no story performs network work and the settled story is the
 * form at rest; submitting and the confirmation state stay
 * covered by the page's tests.
 */
const meta: Meta<typeof ForgotPasswordPage> = {
  title: 'Hosts/Web/Pages/ForgotPasswordPage',
  component: ForgotPasswordPage,
};

export default meta;
type Story = StoryObj<typeof ForgotPasswordPage>;

const storySupabase = {
  auth: {
    resetPasswordForEmail: () =>
      Promise.resolve({data: {}, error: null}),
  },
} as unknown as SupabaseClient;

export const Form: Story = {
  render: () => (
    <SupabaseClientProvider client={storySupabase}>
      <MemoryRouter initialEntries={['/forgot-password']}>
        <Routes>
          <Route
            path="/forgot-password"
            element={<ForgotPasswordPage />}
          />
        </Routes>
      </MemoryRouter>
    </SupabaseClientProvider>
  ),
};
