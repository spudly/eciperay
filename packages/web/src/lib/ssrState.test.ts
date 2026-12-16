import type {Session} from '@supabase/supabase-js';
import {dehydrate, QueryClient} from '@tanstack/react-query';

import {
  parseSsrState,
  serializeSsrState,
  sessionFromSnapshot,
  snapshotSession,
  type SsrState,
} from './ssrState.js';

describe('SSR state serialization', () => {
  test('round-trips the session snapshot, locale, and the dehydrated cache', () => {
    const state: SsrState = {
      assets: {scripts: [], styles: []},
      locale: 'en-XA',
      session: null,
      dehydratedState: {mutations: [], queries: []},
    };

    expect(parseSsrState(serializeSsrState(state))).toEqual(state);
  });

  test('escapes `<` so recipe content cannot break out of the state script', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['recipe'], {title: 'Evil </script> soup'});
    const state: SsrState = {
      assets: {scripts: [], styles: []},
      locale: 'en-US',
      session: null,
      dehydratedState: dehydrate(queryClient),
    };

    const serialized = serializeSsrState(state);

    expect(serialized).not.toContain('</script>');
    expect(parseSsrState(serialized)).toEqual(state);
  });
});

describe('session snapshots', () => {
  const session = {
    access_token: 'access-token-value',
    expires_at: 1_900_000_000,
    expires_in: 3600,
    refresh_token: 'refresh-token-value',
    token_type: 'bearer',
    user: {id: 'user-1'},
  } as Session;

  test('snapshotSession keeps the user and expiry and drops the tokens', () => {
    const snapshot = snapshotSession(session);

    expect(snapshot).toEqual({expiresAt: 1_900_000_000, user: {id: 'user-1'}});
    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain('access-token-value');
    expect(serialized).not.toContain('refresh-token-value');
  });

  test('snapshotSession maps a missing expiry to null', () => {
    const {expires_at: _expiresAt, ...withoutExpiry} = session;

    expect(snapshotSession(withoutExpiry as Session).expiresAt).toBeNull();
  });

  test('sessionFromSnapshot rebuilds a tokenless session seed', () => {
    const seed = sessionFromSnapshot(snapshotSession(session));

    expect(seed.user).toEqual({id: 'user-1'});
    expect(seed.expires_at).toBe(1_900_000_000);
    expect(seed.access_token).toBe('');
    expect(seed.refresh_token).toBe('');
    expect(seed.token_type).toBe('bearer');
    expect(seed.expires_in).toBe(0);
  });

  test('sessionFromSnapshot maps a null expiry back to undefined', () => {
    const seed = sessionFromSnapshot({expiresAt: null, user: session.user});

    expect(seed.expires_at).toBeUndefined();
  });
});
