import type {Session, SupabaseClient, User} from '@supabase/supabase-js';
import {vi} from 'vitest';

import {readSessionFromCookieHeader, resolveSsrSession} from './ssrSession.js';

const session = {
  access_token: 'access-token-1',
  refresh_token: 'refresh-token-1',
  user: {id: 'user-1'},
} as unknown as Session;

const sessionCookie = (value: string) =>
  `sb-testproject-auth-token=${encodeURIComponent(value)}`;

describe('readSessionFromCookieHeader', () => {
  test('returns null without a cookie header', () => {
    expect(readSessionFromCookieHeader(undefined)).toBeNull();
  });

  test('returns null when no cookie part carries a value', () => {
    expect(readSessionFromCookieHeader('session-cookie-without-equals')).toBeNull();
  });

  test('returns null when the header has no session cookie', () => {
    expect(
      readSessionFromCookieHeader('theme=dark; other=value'),
    ).toBeNull();
  });

  test('parses the session the client dual-wrote', () => {
    const header = `theme=dark; ${sessionCookie(JSON.stringify(session))}`;

    expect(readSessionFromCookieHeader(header)).toEqual(session);
  });

  test('returns null for a value that is not valid percent-encoding', () => {
    expect(
      readSessionFromCookieHeader('sb-testproject-auth-token=%'),
    ).toBeNull();
  });

  test('returns null for a value that is not JSON', () => {
    expect(
      readSessionFromCookieHeader(sessionCookie('not-json')),
    ).toBeNull();
  });

  test('returns null for JSON that is not a session object', () => {
    expect(readSessionFromCookieHeader(sessionCookie('null'))).toBeNull();
    expect(readSessionFromCookieHeader(sessionCookie('42'))).toBeNull();
  });

  test('returns null for JSON without an access token', () => {
    expect(
      readSessionFromCookieHeader(sessionCookie(JSON.stringify({user: {}}))),
    ).toBeNull();
  });

  test('returns null for JSON whose access token is not a string', () => {
    expect(
      readSessionFromCookieHeader(
        sessionCookie(JSON.stringify({access_token: 42})),
      ),
    ).toBeNull();
  });
});

describe('resolveSsrSession', () => {
  const makeSupabase = (
    getUser: SupabaseClient['auth']['getUser'],
  ): SupabaseClient =>
    ({auth: {getUser}} as unknown as SupabaseClient);

  test('resolves null without calling Supabase when there is no session cookie', async () => {
    const getUser = vi.fn();
    const supabase = makeSupabase(getUser);

    await expect(resolveSsrSession(supabase, undefined)).resolves.toBeNull();
    expect(getUser).not.toHaveBeenCalled();
  });

  test('returns the session with the validated user', async () => {
    const validatedUser = {id: 'user-1', email: 'a@example.com'} as User;
    const getUser = vi
      .fn()
      .mockResolvedValue({data: {user: validatedUser}, error: null});
    const supabase = makeSupabase(getUser);

    await expect(
      resolveSsrSession(supabase, sessionCookie(JSON.stringify(session))),
    ).resolves.toEqual({...session, user: validatedUser});
    expect(getUser).toHaveBeenCalledWith('access-token-1');
  });

  test('resolves null when Supabase rejects the token', async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: {user: null},
      error: {message: 'invalid token'},
    });
    const supabase = makeSupabase(getUser);

    await expect(
      resolveSsrSession(supabase, sessionCookie(JSON.stringify(session))),
    ).resolves.toBeNull();
  });

  test('resolves null when Supabase returns no user and no error', async () => {
    const getUser = vi
      .fn()
      .mockResolvedValue({data: {user: null}, error: null});
    const supabase = makeSupabase(getUser);

    await expect(
      resolveSsrSession(supabase, sessionCookie(JSON.stringify(session))),
    ).resolves.toBeNull();
  });
});
