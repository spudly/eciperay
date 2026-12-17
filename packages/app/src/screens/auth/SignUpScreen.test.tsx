import React from 'react';
import {Alert, Linking} from 'react-native';
import {act, fireEvent, waitFor} from '@testing-library/react-native';

import {renderWithProviders} from '../../__tests__/testUtils';
import {AUTH_DEEP_LINK_REDIRECT_URL} from '../../lib/authDeepLink';
import {signInHref} from '../../lib/deepLinks';
import {eciperay} from '../../lib/api';
import {supabase} from '../../lib/supabase';

import {SignUpScreen} from './SignUpScreen';

jest.mock('../../lib/supabase', () => ({
  supabase: {auth: {signUp: jest.fn()}},
}));
jest.mock('../../lib/api');

const mockSignUp = supabase.auth.signUp as jest.Mock;
const mockSyncUser = eciperay.auth.syncUser as jest.Mock;
const mockAlert = jest.spyOn(Alert, 'alert').mockReturnValue();
jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

describe('SignUpScreen', () => {
  test('renders sign up form', async () => {
    const {getByLabelText} = await renderWithProviders(<SignUpScreen />);
    expect(getByLabelText('Your name')).toBeTruthy();
    expect(getByLabelText('Email')).toBeTruthy();
    expect(getByLabelText('Password')).toBeTruthy();
  });

  test('syncs user when session is returned', async () => {
    mockSignUp.mockResolvedValue({data: {session: {}}, error: null});
    mockSyncUser.mockImplementation(async () => {});
    const {getByLabelText, getByText} = await renderWithProviders(
      <SignUpScreen />,
    );
    await act(async () => {
      await fireEvent.changeText(getByLabelText('Email'), 'user@test.com');
      await Promise.resolve();
    });
    await fireEvent.press(getByText('Create Account'));
    await waitFor(() => {
      expect(mockSyncUser).toHaveBeenCalled();
    });
  });

  test('shows confirmation alert when email confirmation required', async () => {
    mockSyncUser.mockClear();
    mockSignUp.mockResolvedValue({data: {session: null}, error: null});
    const {getByLabelText, getByText} = await renderWithProviders(
      <SignUpScreen />,
    );
    await act(async () => {
      await fireEvent.changeText(getByLabelText('Email'), 'user@test.com');
      await Promise.resolve();
    });
    await fireEvent.press(getByText('Create Account'));
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith(
        'Check your email',
        expect.any(String),
      );
    });
    // The unconfirmed sign-up must point the confirmation link at the
    // auth deep link (#1110) and must not sync a user the API has no
    // session for — the sync happens when the confirmed session arrives.
    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          emailRedirectTo: AUTH_DEEP_LINK_REDIRECT_URL,
        }),
      }),
    );
    expect(mockSyncUser).not.toHaveBeenCalled();
  });

  test('shows error alert on sign up failure', async () => {
    mockSignUp.mockResolvedValue({
      data: {session: null},
      error: new Error('Email taken'),
    });
    const {getByLabelText, getByText} = await renderWithProviders(
      <SignUpScreen />,
    );
    await act(async () => {
      await fireEvent.changeText(getByLabelText('Email'), 'user@test.com');
      await Promise.resolve();
    });
    await fireEvent.press(getByText('Create Account'));
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith('Sign up failed', 'Email taken');
    });
  });

  test('shows a field error and makes no auth call for a malformed email', async () => {
    mockSignUp.mockClear();
    mockAlert.mockClear();
    const {getByLabelText, getByText} = await renderWithProviders(
      <SignUpScreen />,
    );
    await act(async () => {
      await fireEvent.changeText(getByLabelText('Email'), 'stephen');
      await Promise.resolve();
    });
    await fireEvent.press(getByText('Create Account'));
    await waitFor(() => {
      expect(getByText('Enter a valid email address')).toBeTruthy();
    });
    expect(mockSignUp).not.toHaveBeenCalled();
    expect(mockAlert).not.toHaveBeenCalled();
  });

  test('opens the sign-in deep link', async () => {
    const {getByText} = await renderWithProviders(<SignUpScreen />);
    await fireEvent.press(getByText('Already have an account? Sign in'));
    expect(Linking.openURL).toHaveBeenCalledWith(signInHref);
  });
});
