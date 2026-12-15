import type {Session, SupabaseClient} from '@supabase/supabase-js';

/**
 * The session cookie the web client dual-writes alongside its
 * localStorage session (#793, authSessionCookieStorage): the
 * cookie's name is the Supabase storage key itself,
 * `sb-<project-ref>-auth-token`, and its value is the stored
 * session JSON, percent-encoded by the writer. The API server
 * reads the same cookie the same way (packages/server
 * getAuthUser.extractSessionTokenFromCookieHeader).
 */
const AUTH_SESSION_COOKIE_KEY = /^sb-.+-auth-token$/;

/**
 * Parse the session out of a Cookie header for an SSR request
 * (#984). Returns null when the header carries no session cookie or
 * the value does not parse as a session — the caller renders the
 * signed-out page, exactly as the client would after a failed
 * session restore.
 */
export const readSessionFromCookieHeader = (
  cookieHeader: string | undefined,
): Session | null => {
  if (!cookieHeader) {
    return null;
  }
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) {
      continue;
    }
    const name = part.slice(0, eq).trim();
    if (!AUTH_SESSION_COOKIE_KEY.test(name)) {
      continue;
    }
    let raw = part.slice(eq + 1).trim();
    try {
      raw = decodeURIComponent(raw);
    } catch {
      return null;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        parsed !== null &&
        typeof parsed === 'object' &&
        'access_token' in parsed &&
        typeof (parsed as {access_token: unknown}).access_token === 'string'
      ) {
        return parsed as Session;
      }
    } catch {
      // Malformed session JSON: no usable credential.
      return null;
    }
    return null;
  }
  return null;
};

/**
 * Resolve the session an SSR request renders with: parse the cookie,
 * then validate the access token through Supabase (the same
 * `auth.getUser` check the API applies) and render with the
 * validated user, so a forged or stale cookie never personalizes a
 * page. Any failure — no cookie, a rejected token, an unreachable
 * auth server — resolves to null (the signed-out render) rather
 * than failing the page.
 */
export const resolveSsrSession = async (
  supabase: SupabaseClient,
  cookieHeader: string | undefined,
): Promise<Session | null> => {
  const session = readSessionFromCookieHeader(cookieHeader);
  if (!session) {
    return null;
  }
  const {data, error} = await supabase.auth.getUser(session.access_token);
  if (error || !data.user) {
    return null;
  }
  return {...session, user: data.user};
};
