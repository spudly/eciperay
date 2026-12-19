import React from 'react';
import {renderHook, act} from '@testing-library/react';
import type {Session, SupabaseClient} from '@supabase/supabase-js';

import {AnalyticsProvider} from './AnalyticsProvider.js';
import {
  AuthProvider,
  createAuthSessionRejectedError,
  useAuth,
} from './AuthProvider.js';
import type {AnalyticsClient} from './createAnalytics.js';

type AuthStateChangeCallback = (event: string, session: unknown) => void;

const makeSupabase = () => {
  const unsubscribe = jest.fn();
  const onAuthStateChange = jest.fn((_callback: AuthStateChangeCallback) => ({
    data: {subscription: {unsubscribe}},
  }));
  const getSession = jest.fn().mockResolvedValue({data: {session: null}});
  return {
    client: {
      auth: {getSession, onAuthStateChange},
    } as unknown as SupabaseClient,
    getSession,
    onAuthStateChange,
    unsubscribe,
  };
};

describe('AuthProvider', () => {
  test('starts loading then resolves session', () => {
    const {client, getSession} = makeSupabase();
    getSession.mockReturnValue(
      new Promise(() => {
        // Never resolves: the test keeps session loading pending.
      }),
    );
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider supabase={client}>{children}</AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    expect(result.current.isLoading).toBe(true);
  });

  test('starts settled with a provided initial session (#984)', () => {
    const {client, getSession} = makeSupabase();
    getSession.mockReturnValue(
      new Promise(() => {
        // Never resolves: the initial state must not wait on it.
      }),
    );
    const initialSession = {
      access_token: 'initial-token',
      user: {id: 'user-1'},
    } as unknown as Session;
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        initialSession={initialSession}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    expect(result.current.isLoading).toBe(false);
    expect(result.current.session).toEqual(initialSession);
  });

  test('starts settled signed-out when the initial session is null (#984)', () => {
    const {client, getSession} = makeSupabase();
    getSession.mockReturnValue(
      new Promise(() => {
        // Never resolves: the initial state must not wait on it.
      }),
    );
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        initialSession={null}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    expect(result.current.isLoading).toBe(false);
    expect(result.current.session).toBeNull();
  });

  test('sets session after getSession resolves', async () => {
    const {client, getSession} = makeSupabase();
    const session = {access_token: 'abc', user: {id: 'u1'}};
    getSession.mockResolvedValue({data: {session}});
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider supabase={client}>{children}</AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(session);
    expect(result.current.isLoading).toBe(false);
  });

  test('updates session on auth state change', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider supabase={client}>{children}</AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'xyz', user: {id: 'u2'}};
    act(() => {
      callback('SIGNED_IN', newSession);
    });
    expect(result.current.session).toEqual(newSession);
  });

  test('calls onAuthenticated when auth state changes to a session', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const onAuthenticated = jest.fn(() => Promise.resolve());
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
      >
        {children}
      </AuthProvider>
    );
    renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'xyz', user: {id: 'u2'}};
    act(() => {
      callback('SIGNED_IN', newSession);
    });
    expect(onAuthenticated).toHaveBeenCalledWith(newSession);
  });

  test('clears the session when onAuthenticated rejects with a session-rejected error during an auth state change', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const onAuthenticated = jest.fn(() =>
      Promise.reject(
        createAuthSessionRejectedError(
          'sign-out failed after token rejection',
        ),
      ),
    );
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'xyz', user: {id: 'u2'}};
    act(() => {
      callback('SIGNED_IN', newSession);
    });
    expect(result.current.session).toEqual(newSession);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toBeNull();
    expect(onSignedOut).toHaveBeenCalled();
  });

  test('does not discard a newer session when an earlier onAuthenticated rejects', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    let rejectFirst: (error: Error) => void = () => {
      // Reassigned by the promise executor below before any call.
    };
    const firstAttempt = new Promise<void>((_resolve, reject) => {
      rejectFirst = reject;
    });
    const onAuthenticated = jest.fn((session: {access_token: string}) =>
      session.access_token === 'old-token' ? firstAttempt : Promise.resolve(),
    );
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const oldSession = {access_token: 'old-token', user: {id: 'u2'}};
    const newSession = {access_token: 'new-token', user: {id: 'u2'}};
    act(() => {
      callback('SIGNED_IN', oldSession);
      callback('TOKEN_REFRESHED', newSession);
    });
    expect(result.current.session).toEqual(newSession);
    await act(async () => {
      rejectFirst(createAuthSessionRejectedError('stale lifecycle failure'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(newSession);
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  test('preserves the session when onAuthenticated rejects with a transient 503 during TOKEN_REFRESHED', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const onAuthenticated = jest.fn(() =>
      Promise.reject(
        Object.assign(new Error('API error 503: /auth/sync'), {status: 503}),
      ),
    );
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'xyz', user: {id: 'u2'}};
    act(() => {
      callback('TOKEN_REFRESHED', newSession);
    });
    expect(result.current.session).toEqual(newSession);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(newSession);
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  test('does not discard a newer session when the restored session onAuthenticated later rejects with a session-rejected error', async () => {
    const {client, getSession, onAuthStateChange} = makeSupabase();
    const restoredSession = {access_token: 'restored-token'};
    getSession.mockResolvedValue({data: {session: restoredSession}});
    let rejectRestored: (error: Error) => void = () => {
      // Reassigned by the promise executor below before any call.
    };
    const restoredAttempt = new Promise<void>((_resolve, reject) => {
      rejectRestored = reject;
    });
    const onAuthenticated = jest.fn(
      (session: {access_token: string}) =>
        session.access_token === 'restored-token'
          ? restoredAttempt
          : Promise.resolve(),
    );
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(restoredSession);
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'new-token'};
    act(() => {
      callback('SIGNED_IN', newSession);
    });
    expect(result.current.session).toEqual(newSession);
    await act(async () => {
      rejectRestored(
        createAuthSessionRejectedError('stale recovery failure'),
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(newSession);
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  test('clears a restored session when onAuthenticated rejects with a session-rejected error and no newer session replaced it', async () => {
    const {client, getSession} = makeSupabase();
    const session = {access_token: 'restored-token'};
    getSession.mockResolvedValue({data: {session}});
    const onAuthenticated = jest.fn(() =>
      Promise.reject(
        createAuthSessionRejectedError(
          'sign-out failed after token rejection',
        ),
      ),
    );
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  test('routes a synchronously throwing onAuthenticated through the auth-event recovery path', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const onAuthenticated = jest.fn(() => {
      throw createAuthSessionRejectedError(
        'sign-out failed after token rejection',
      );
    });
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'token-1'};
    act(() => {
      callback('SIGNED_IN', newSession);
    });
    expect(result.current.session).toEqual(newSession);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toBeNull();
    expect(onSignedOut).toHaveBeenCalled();
  });

  test('preserves the session when onAuthenticated synchronously throws a non-Error value during an auth state change', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const onAuthenticated = jest.fn(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- the test deliberately throws a non-Error value to pin the provider's non-Error handling
      throw 'sync exploded';
    });
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'token-non-error', user: {id: 'u2'}};
    act(() => {
      callback('SIGNED_IN', newSession);
    });
    expect(result.current.session).toEqual(newSession);
    // The thrown string is wrapped in a plain (untagged) Error, so the
    // recovery path treats it as an ordinary sync failure: the session
    // is preserved and signed-out cleanup does not run.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(newSession);
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  test('preserves a restored session when onAuthenticated rejects with an ordinary sync failure', async () => {
    const {client, getSession} = makeSupabase();
    const session = {access_token: 'abc', user: {id: 'u1'}};
    getSession.mockResolvedValue({data: {session}});
    const onAuthenticated = jest.fn(() =>
      Promise.reject(
        Object.assign(new Error('API error 503: /auth/sync'), {status: 503}),
      ),
    );
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(session);
    expect(result.current.isLoading).toBe(false);
  });

  test('calls onAuthenticated when session is restored', async () => {
    const {client, getSession} = makeSupabase();
    const session = {access_token: 'abc', user: {id: 'u1'}};
    getSession.mockResolvedValue({data: {session}});
    const onAuthenticated = jest.fn(() => Promise.resolve());
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
      >
        {children}
      </AuthProvider>
    );
    renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    expect(onAuthenticated).toHaveBeenCalledWith(session);
  });

  test('calls onSignedOut when auth state changes to null', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    act(() => {
      callback('SIGNED_IN', {access_token: 'xyz', user: {id: 'u2'}});
    });
    expect(result.current.session).not.toBeNull();
    act(() => {
      callback('SIGNED_OUT', null);
    });
    expect(onSignedOut).toHaveBeenCalled();
    expect(result.current.session).toBeNull();
  });

  test('sets isLoading false when getSession rejects', async () => {
    const {client, getSession} = makeSupabase();
    getSession.mockRejectedValue(new Error('network'));
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider supabase={client}>{children}</AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.session).toBeNull();
  });

  test('logs the restore failure when getSession resolves with an error (#885)', async () => {
    const {client, getSession} = makeSupabase();
    getSession.mockResolvedValue({
      data: {session: null},
      error: new Error('refresh token failure'),
    });
    const log = jest.fn();
    const analytics = {log} as unknown as AnalyticsClient;
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AnalyticsProvider analytics={analytics}>
        <AuthProvider supabase={client}>{children}</AuthProvider>
      </AnalyticsProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.session).toBeNull();
    expect(log).toHaveBeenCalledWith(
      'warn',
      'auth.session_restore_failed',
      {failure: 'returned_error', error_name: 'Error'},
    );
  });

  test('logs the restore failure when getSession rejects (#885)', async () => {
    const {client, getSession} = makeSupabase();
    getSession.mockRejectedValue(new Error('network'));
    const log = jest.fn();
    const analytics = {log} as unknown as AnalyticsClient;
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AnalyticsProvider analytics={analytics}>
        <AuthProvider supabase={client}>{children}</AuthProvider>
      </AnalyticsProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.session).toBeNull();
    expect(log).toHaveBeenCalledWith(
      'warn',
      'auth.session_restore_failed',
      {failure: 'thrown', error_name: 'Error'},
    );
  });

  test('logs UnknownError when getSession rejects with a non-Error value (#885)', async () => {
    const {client, getSession} = makeSupabase();
    getSession.mockRejectedValue('restore exploded');
    const log = jest.fn();
    const analytics = {log} as unknown as AnalyticsClient;
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AnalyticsProvider analytics={analytics}>
        <AuthProvider supabase={client}>{children}</AuthProvider>
      </AnalyticsProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.session).toBeNull();
    expect(log).toHaveBeenCalledWith('warn', 'auth.session_restore_failed', {
      failure: 'thrown',
      error_name: 'UnknownError',
    });
  });

  test('unsubscribes on unmount', async () => {
    const {client, unsubscribe} = makeSupabase();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider supabase={client}>{children}</AuthProvider>
    );
    const {unmount} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });

  test.each([
    ['an Error', new Error('sign-out failed')],
    ['a non-Error', 'sign-out exploded'],
  ])(
    'keeps the signed-out state when onSignedOut rejects with %s',
    async (_label, failure) => {
      const {client, onAuthStateChange} = makeSupabase();
      const onSignedOut = jest.fn().mockRejectedValue(failure);
      const wrapper = ({children}: {children: React.ReactNode}) => (
        <AuthProvider supabase={client} onSignedOut={onSignedOut}>
          {children}
        </AuthProvider>
      );
      const {result} = renderHook(() => useAuth(), {wrapper});
      await act(async () => {
        await Promise.resolve();
      });
      const callback = onAuthStateChange.mock.calls[0]?.[0];
      if (!callback) {
        throw new Error('onAuthStateChange was not registered');
      }
      act(() => {
        callback('SIGNED_IN', {access_token: 'xyz', user: {id: 'u2'}});
      });
      expect(result.current.session).not.toBeNull();
      act(() => {
        callback('SIGNED_OUT', null);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(onSignedOut).toHaveBeenCalled();
      expect(result.current.session).toBeNull();
    },
  );

  test('preserves the session when onAuthenticated rejects with a non-Error value', async () => {
    const {client, onAuthStateChange} = makeSupabase();
    const onAuthenticated = jest.fn().mockRejectedValue('sync exploded');
    const onSignedOut = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <AuthProvider
        supabase={client}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
      >
        {children}
      </AuthProvider>
    );
    const {result} = renderHook(() => useAuth(), {wrapper});
    await act(async () => {
      await Promise.resolve();
    });
    const callback = onAuthStateChange.mock.calls[0]?.[0];
    if (!callback) {
      throw new Error('onAuthStateChange was not registered');
    }
    const newSession = {access_token: 'xyz', user: {id: 'u2'}};
    act(() => {
      callback('TOKEN_REFRESHED', newSession);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.session).toEqual(newSession);
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  test.each([
    ['an Error', new Error('log broke'), 'log broke'],
    ['a non-Error', 'log exploded', 'log exploded'],
  ])(
    'logs through the subscription catch when the restore logger throws %s',
    async (_label, failure, expectedMessage) => {
      const {client, getSession} = makeSupabase();
      getSession.mockResolvedValue({
        data: {session: null},
        error: new Error('refresh token failure'),
      });
      const log = jest.fn((_level: string, message: string) => {
        if (message === 'auth.session_restore_failed') {
          // eslint-disable-next-line @typescript-eslint/only-throw-error -- the test deliberately throws the case value (Error or not) to force restoreSession to reject
          throw failure;
        }
      });
      const analytics = {log} as unknown as AnalyticsClient;
      const wrapper = ({children}: {children: React.ReactNode}) => (
        <AnalyticsProvider analytics={analytics}>
          <AuthProvider supabase={client}>{children}</AuthProvider>
        </AnalyticsProvider>
      );
      const {result} = renderHook(() => useAuth(), {wrapper});
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(result.current.session).toBeNull();
      expect(log).toHaveBeenCalledWith('warn', 'session restore failed', {
        error: expectedMessage,
      });
    },
  );

  test('useAuth returns default outside provider', () => {
    const {result} = renderHook(() => useAuth());
    expect(result.current.session).toBeNull();
    expect(result.current.isLoading).toBe(true);
  });
});
