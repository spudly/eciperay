/**
 * Cookie-mirroring storage adapter for the Supabase session (#793).
 *
 * The web session lives in `localStorage`, which the server can never
 * see — so /recipes SSR could only ever render the anonymous page. This
 * adapter keeps `localStorage` as the client's store and mirrors the
 * session into a cookie of the same name (`sb-<project-ref>-auth-token`)
 * on every write, so the server can read the session cookie on a
 * document navigation and render the signed-in variant. Token refresh
 * flows through the same `setItem`, so the cookie stays current with no
 * extra plumbing; sign-out's `removeItem` clears it.
 *
 * The cookie is client-managed (not HttpOnly — supabase-js must write
 * it), so its exposure profile is identical to today's `localStorage`
 * session. Attributes: `Path=/`, `SameSite=Lax`, `Secure` on https, and
 * an expiry matched to the session's own `expires_at` when the stored
 * value carries one.
 */

export type CookieJar = {
  write: (cookie: string) => void;
};

const documentCookieJar: CookieJar = {
  write: cookie => {
    document.cookie = cookie;
  },
};

/** The Supabase auth-token storage key (not the `-user` companion). */
export const isSupabaseAuthTokenKey = (key: string): boolean =>
  /^sb-.+-auth-token$/.test(key);

const sessionExpiry = (value: string): Date | null => {
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      'expires_at' in parsed &&
      typeof (parsed as {expires_at: unknown}).expires_at === 'number'
    ) {
      return new Date((parsed as {expires_at: number}).expires_at * 1000);
    }
  } catch {
    // Unparseable value: fall through to the default lifetime below.
  }
  return null;
};

const writeAuthSessionCookie = (
  key: string,
  value: string,
  jar: CookieJar = documentCookieJar,
  secure: boolean = globalThis.location?.protocol === 'https:',
): void => {
  const expiry = sessionExpiry(value);
  // No expires_at in the stored value: mirror for a week — supabase-js
  // rewrites the key on every refresh, so the cookie is renewed long
  // before this lapses while a session is alive.
  const expires = expiry ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const parts = [
    `${key}=${encodeURIComponent(value)}`,
    'Path=/',
    'SameSite=Lax',
    `Expires=${expires.toUTCString()}`,
    `Max-Age=${Math.max(0, Math.floor((expires.getTime() - Date.now()) / 1000))}`,
  ];
  if (secure) {
    parts.push('Secure');
  }
  jar.write(parts.join('; '));
};

export const clearAuthSessionCookie = (
  key: string,
  jar: CookieJar = documentCookieJar,
  secure: boolean = globalThis.location?.protocol === 'https:',
): void => {
  const parts = [
    `${key}=`,
    'Path=/',
    'SameSite=Lax',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'Max-Age=0',
  ];
  if (secure) {
    parts.push('Secure');
  }
  jar.write(parts.join('; '));
};

type WebStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

/**
 * A Web Storage view of the browser's `localStorage` that resolves
 * the global on each call instead of at module load (#984): modules
 * in the SSR bundle's graph import the web Supabase singleton, and
 * evaluating `localStorage` at import time is what forced the
 * bundle to fake browser storage for the whole Node process. Where
 * no Web Storage exists (the server), reads behave as empty
 * storage and writes are dropped — the singleton is never the
 * server's client; this only keeps its module graph loadable
 * off-browser.
 */
export const createLazyLocalStorage = (): WebStorage => ({
  getItem: key => globalThis.localStorage?.getItem(key) ?? null,
  setItem: (key, value) => {
    globalThis.localStorage?.setItem(key, value);
  },
  removeItem: key => {
    globalThis.localStorage?.removeItem(key);
  },
});

/**
 * Wrap a Web Storage object (the client's `localStorage`) so the
 * Supabase auth-token key is dual-written to a cookie. Every other key
 * passes through untouched.
 */
export const createCookieMirroringStorage = (
  base: WebStorage,
  jar: CookieJar = documentCookieJar,
  secure?: boolean,
): WebStorage => ({
  getItem: key => base.getItem(key),
  setItem: (key, value) => {
    base.setItem(key, value);
    if (isSupabaseAuthTokenKey(key)) {
      writeAuthSessionCookie(key, value, jar, secure);
    }
  },
  removeItem: key => {
    base.removeItem(key);
    if (isSupabaseAuthTokenKey(key)) {
      clearAuthSessionCookie(key, jar, secure);
    }
  },
});
