import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import {supabase} from '../../lib/supabase.js';
import {renderWithProviders} from '../../test/testUtils.js';

import {ForgotPasswordPage} from './ForgotPasswordPage.js';

describe('ForgotPasswordPage', () => {
  test('renders the confirmation title from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(<ForgotPasswordPage />, {locale: 'en-XA'});
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.click(screen.getByText('Send Reset Link'));
    await waitFor(() => {
      expect(screen.getByText('Email sent~')).toBeInTheDocument();
    });
  });

  test('sends reset email', async () => {
    await renderWithProviders(<ForgotPasswordPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.click(screen.getByText('Send Reset Link'));
    await waitFor(() => {
      expect(screen.getByText('Email sent')).toBeInTheDocument();
    });
    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalled();
  });

  test('the confirmation back action returns to sign in', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage />}
        />
        <Route
          path="/login"
          element={<div>Sign in page</div>}
        />
      </Routes>,
      {route: '/forgot-password'},
    );
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.click(screen.getByText('Send Reset Link'));
    await waitFor(() => {
      expect(screen.getByText('Email sent')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('link', {name: 'Back to sign in'}),
    );
    await waitFor(() => {
      expect(screen.getByText('Sign in page')).toBeInTheDocument();
    });
  });

  test('shows a field error and makes no auth call for a malformed email', async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockClear();
    await renderWithProviders(<ForgotPasswordPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'stephen');
    await userEvent.click(screen.getByText('Send Reset Link'));
    await waitFor(() => {
      expect(
        screen.getByText('Enter a valid email address'),
      ).toBeInTheDocument();
    });
    expect(supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  test('shows error on failure', async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValueOnce({
      error: Object.assign(new Error('Reset failed'), {
        name: 'AuthError',
        status: 400,
      }) as never,
      data: {},
    });
    await renderWithProviders(<ForgotPasswordPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.click(screen.getByText('Send Reset Link'));
    await waitFor(() => {
      expect(screen.getByText('Reset failed')).toBeInTheDocument();
    });
  });
});
