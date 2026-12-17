import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import {supabase} from '../../lib/supabase.js';
import {renderWithProviders} from '../../test/testUtils.js';

import {SignupPage} from './SignupPage.js';

const mockUseAuth = vi.fn();

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {...actual, useAuth: () => mockUseAuth()};
});

describe('SignupPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        session: {
          access_token: 't',
          user: {id: '1', email: 'a@b.com'},
        } as never,
        user: {id: '1', email: 'a@b.com'} as never,
      },
      error: null,
    });
  });

  test('redirects when session exists', async () => {
    mockUseAuth.mockReturnValue({
      session: {access_token: 't'},
      isLoading: false,
    });
    await renderWithProviders(<SignupPage />, {withAuth: false});
    expect(screen.queryByText('Create account')).not.toBeInTheDocument();
  });

  test('signs up with session', async () => {
    await renderWithProviders(<SignupPage />, {withAuth: false});
    await userEvent.type(screen.getByLabelText('Your name'), 'Test');
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'pass1234');
    await userEvent.click(screen.getByText('Create Account'));
    await waitFor(() => {
      expect(supabase.auth.signUp).toHaveBeenCalled();
    });
  });

  test('renders the confirmation title from the en-XA Lingui catalog (#465)', async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: {session: null, user: {id: '1', email: 'a@b.com'} as never},
      error: null,
    });
    await renderWithProviders(<SignupPage />, {
      withAuth: false,
      locale: 'en-XA',
    });
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'pass1234');
    await userEvent.click(screen.getByText('Create Account'));
    await waitFor(() => {
      expect(screen.getByText('Check your email~')).toBeInTheDocument();
    });
  });

  test('shows confirmation when no session', async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: {session: null, user: {id: '1', email: 'a@b.com'} as never},
      error: null,
    });
    await renderWithProviders(<SignupPage />, {withAuth: false});
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'pass1234');
    await userEvent.click(screen.getByText('Create Account'));
    await waitFor(() => {
      expect(screen.getByText('Check your email')).toBeInTheDocument();
      expect(
        screen.getByText(
          'A confirmation link is headed to a@b.com — confirm there, then sign in.',
        ),
      ).toBeInTheDocument();
    });
  });

  test('sends the confirmation link back to this origin sign-in (#1110)', async () => {
    await renderWithProviders(<SignupPage />, {withAuth: false});
    await userEvent.type(screen.getByLabelText('Your name'), 'Test');
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'pass1234');
    await userEvent.click(screen.getByText('Create Account'));
    await waitFor(() => {
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: 'a@b.com',
        password: 'pass1234',
        options: {
          data: {display_name: 'Test'},
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
    });
  });

  test('navigates back to sign in from the confirmation', async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: {session: null, user: {id: '1', email: 'a@b.com'} as never},
      error: null,
    });
    await renderWithProviders(
      <Routes>
        <Route
          path="/"
          element={<SignupPage />}
        />
        <Route
          path="/login"
          element={<div>Sign in screen</div>}
        />
      </Routes>,
      {withAuth: false},
    );
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'pass1234');
    await userEvent.click(screen.getByText('Create Account'));
    await waitFor(() => {
      expect(screen.getByText('Check your email')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByText('Back to sign in'));
    await waitFor(() => {
      expect(screen.getByText('Sign in screen')).toBeInTheDocument();
    });
  });

  test('shows a field error and makes no auth call for a malformed email', async () => {
    vi.mocked(supabase.auth.signUp).mockClear();
    await renderWithProviders(<SignupPage />, {withAuth: false});
    await userEvent.type(screen.getByLabelText('Email'), 'stephen');
    await userEvent.type(screen.getByLabelText('Password'), 'pass1234');
    await userEvent.click(screen.getByText('Create Account'));
    await waitFor(() => {
      expect(
        screen.getByText('Enter a valid email address'),
      ).toBeInTheDocument();
    });
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  test('shows error on failure', async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValueOnce({
      data: {session: null, user: null},
      error: Object.assign(new Error('Signup failed'), {
        name: 'AuthError',
        status: 400,
      }) as never,
    });
    await renderWithProviders(<SignupPage />, {withAuth: false});
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'pass');
    await userEvent.click(screen.getByText('Create Account'));
    await waitFor(() => {
      expect(screen.getByText('Signup failed')).toBeInTheDocument();
    });
  });
});
