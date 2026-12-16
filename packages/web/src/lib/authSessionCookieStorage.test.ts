import {vi} from 'vitest';

import {
  createCookieMirroringStorage,
  createLazyLocalStorage,
  isSupabaseAuthTokenKey,
  type CookieJar,
} from './authSessionCookieStorage.js';

const AUTH_KEY = 'sb-testproject-auth-token';

const makeBase = () => {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
};

const makeJar = () => {
  const written: string[] = [];
  const jar: CookieJar = {
    write: cookie => {
      written.push(cookie);
    },
  };
  return {jar, written};
};

const sessionValue = (expiresAt: number) =>
  JSON.stringify({access_token: 'token-123', expires_at: expiresAt});

describe('isSupabaseAuthTokenKey', () => {
  test('matches the main auth-token key but not the -user companion', () => {
    expect(isSupabaseAuthTokenKey(AUTH_KEY)).toBe(true);
    expect(isSupabaseAuthTokenKey(`${AUTH_KEY}-user`)).toBe(false);
    expect(isSupabaseAuthTokenKey('other-key')).toBe(false);
  });
});

describe('createCookieMirroringStorage', () => {
  test('setItem of the auth key writes localStorage and the cookie', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, false);
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;

    storage.setItem(AUTH_KEY, sessionValue(expiresAt));

    expect(base.store.get(AUTH_KEY)).toBe(sessionValue(expiresAt));
    expect(written).toHaveLength(1);
    expect(written[0]).toContain(
      `${AUTH_KEY}=${encodeURIComponent(sessionValue(expiresAt))}`,
    );
    expect(written[0]).toContain('Path=/');
    expect(written[0]).toContain('SameSite=Lax');
    expect(written[0]).toContain(
      `Expires=${new Date(expiresAt * 1000).toUTCString()}`,
    );
    expect(written[0]).not.toContain('Secure');
  });

  test('setItem adds Secure when told the page is https', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, true);

    storage.setItem(AUTH_KEY, sessionValue(0));

    expect(written[0]).toContain('Secure');
  });

  test('a token refresh (second setItem) rewrites the cookie with the new value', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, false);

    storage.setItem(AUTH_KEY, sessionValue(1000));
    storage.setItem(AUTH_KEY, sessionValue(2000));

    expect(written).toHaveLength(2);
    expect(written[1]).toContain(encodeURIComponent(sessionValue(2000)));
  });

  test('removeItem of the auth key clears localStorage and expires the cookie', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, false);
    storage.setItem(AUTH_KEY, sessionValue(1000));
    written.length = 0;

    storage.removeItem(AUTH_KEY);

    expect(base.store.has(AUTH_KEY)).toBe(false);
    expect(written).toHaveLength(1);
    expect(written[0]).toContain(`${AUTH_KEY}=;`);
    expect(written[0]).toContain('Max-Age=0');
    expect(written[0]).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  });

  test('removeItem adds Secure to the clearing cookie when told the page is https', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, true);

    storage.removeItem(AUTH_KEY);

    expect(written[0]).toContain('Secure');
  });

  test('non-auth keys never touch the cookie jar', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, false);

    storage.setItem('preferences', 'dark');
    storage.removeItem('preferences');
    storage.setItem(`${AUTH_KEY}-user`, '{}');

    expect(written).toHaveLength(0);
    expect(storage.getItem('preferences')).toBeNull();
  });

  test('getItem reads through to the base storage', () => {
    const base = makeBase();
    const {jar} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, false);
    base.setItem(AUTH_KEY, 'stored');

    expect(storage.getItem(AUTH_KEY)).toBe('stored');
  });
});

describe('createCookieMirroringStorage edge cases', () => {
  test('an unparseable session value still mirrors with the default lifetime', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, false);

    storage.setItem(AUTH_KEY, 'not-json');

    expect(written).toHaveLength(1);
    expect(written[0]).toContain('Max-Age=');
  });

  test('a session value without a numeric expires_at uses the default lifetime', () => {
    const base = makeBase();
    const {jar, written} = makeJar();
    const storage = createCookieMirroringStorage(base, jar, false);

    storage.setItem(AUTH_KEY, JSON.stringify({access_token: 't'}));

    expect(written).toHaveLength(1);
    expect(written[0]).toContain('Expires=');
  });
});

describe('createLazyLocalStorage', () => {
  test('delegates to the browser localStorage when one exists', () => {
    const storage = createLazyLocalStorage();

    storage.setItem('lazy-key', 'lazy-value');
    expect(localStorage.getItem('lazy-key')).toBe('lazy-value');
    expect(storage.getItem('lazy-key')).toBe('lazy-value');
    expect(storage.getItem('missing-key')).toBeNull();

    storage.removeItem('lazy-key');
    expect(localStorage.getItem('lazy-key')).toBeNull();
  });

  test('behaves as empty storage where no Web Storage exists', () => {
    vi.stubGlobal('localStorage', undefined);
    try {
      const storage = createLazyLocalStorage();

      expect(storage.getItem('lazy-key')).toBeNull();
      expect(() => {
        storage.setItem('lazy-key', 'lazy-value');
        storage.removeItem('lazy-key');
      }).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
