import type {Request} from 'express';
import type {User} from '@supabase/supabase-js';

import {supabase} from '../supabase.js';

import {recordHandledFailure} from './handledFailures.js';
import {logger} from './logger.js';
import {serverLog} from './posthogLogs.js';

export const extractBearerToken = (req: Request): string | null => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

/**
 * The session cookie the web client dual-writes alongside its
 * localStorage session (#793, packages/web authSessionCookieStorage):
 * the cookie's name is the Supabase storage key itself,
 * `sb-<project-ref>-auth-token` (never the `-user` companion), and its
 * value is the stored session JSON, percent-encoded by the writer.
 */
const AUTH_SESSION_COOKIE_KEY = /^sb-.+-auth-token$/;

/**
 * How the Authorization header was shaped, for telemetry (#951):
 * `extractBearerToken` collapses every unusable header into null, so
 * this classification is what tells an absent header (anonymous traffic,
 * health checks, crawlers) from a malformed one (a client that failed
 * to attach its bearer token). Classification only — the header VALUE
 * is never logged.
 */
export type AuthHeaderShape =
  | 'absent'
  | 'non_bearer'
  | 'bearer_empty'
  | 'bearer_present';

export const authHeaderShape = (req: Request): AuthHeaderShape => {
  const header = req.headers.authorization;
  if (!header) {
    return 'absent';
  }
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer') {
    return 'non_bearer';
  }
  return token ? 'bearer_present' : 'bearer_empty';
};

/**
 * Whether the Cookie header carries a session cookie (#951): only the
 * cookie NAME is matched against the session-cookie pattern — the value
 * is never read here and never logged.
 */
export const hasSessionCookie = (req: Request): boolean => {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) {
    return false;
  }
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    const name = (eq === -1 ? part : part.slice(0, eq)).trim();
    if (AUTH_SESSION_COOKIE_KEY.test(name)) {
      return true;
    }
  }
  return false;
};

const USER_AGENT_MAX_LENGTH = 200;

/**
 * Privacy-safe request context for the missing-token telemetry (#951):
 * route template (or the query-stripped path when no route matched yet),
 * method, truncated user-agent, origin, header shape, and session-cookie
 * presence. Metadata and booleans ONLY — never a token, a cookie value,
 * or a query string (which can carry shared-link secrets).
 */
const missingTokenRequestAttributes = (
  req: Request | undefined,
): Record<string, string | boolean> => {
  /* c8 ignore next 3 -- every caller passes a request; the undefined case is defensive */
  if (!req) {
    return {};
  }
  const rawRoutePath: unknown = (req.route as {path?: unknown} | undefined)
    ?.path;
  const routePath = typeof rawRoutePath === 'string' ? rawRoutePath : undefined;
  const route = routePath
    ? `${req.baseUrl ?? ''}${routePath}`
    : (req.originalUrl ?? req.url ?? '').split('?')[0];
  const userAgent = req.headers['user-agent'];
  const origin = req.headers.origin;
  return {
    ...(route ? {route} : {}),
    ...(req.method ? {method: req.method} : {}),
    ...(userAgent
      ? {user_agent: userAgent.slice(0, USER_AGENT_MAX_LENGTH)}
      : {}),
    ...(origin ? {origin} : {}),
    auth_header_shape: authHeaderShape(req),
    session_cookie_present: hasSessionCookie(req),
  };
};

/**
 * The three ways a bearer-token lookup can end. `invalid` means the credential
 * itself was rejected (or is absent) — callers answer 401. `unavailable` means
 * the lookup failed transiently (Supabase auth outage, network failure, 5xx):
 * the credential may well be valid, so callers must NOT treat it as a rejected
 * token — requireAuth answers 503, which clients rethrow instead of signing the
 * user out.
 */
export type AuthUserLookup =
  | {status: 'authenticated'; user: User}
  | {status: 'invalid'}
  | {status: 'unavailable'};

/**
 * Supabase reports a rejected credential with an HTTP 401/403 on the getUser
 * error. One exception to the status rule: when the auth server answers
 * `session_not_found` (the JWT's session row is gone — signed out, deleted, or
 * terminated), auth-js converts it to an `AuthSessionMissingError` with status
 * 400, so the error name must be checked before the status fallback. Anything
 * else — a 5xx, or a retryable fetch failure with no meaningful status — is a
 * transient lookup failure.
 */
const isCredentialRejection = (error: {
  status?: number;
  name?: string;
}): boolean =>
  error.name === 'AuthSessionMissingError' ||
  error.status === 401 ||
  error.status === 403;

type SupabaseAuthErrorInfo = {
  status?: number;
  name?: string;
  code?: string;
};

/**
 * The classified reason a credential was rejected, for telemetry (#805):
 * `session_missing` is the session_not_found case (auth-js surfaces it as
 * an AuthSessionMissingError with status 400) — the leading suspect for
 * users being signed out on the first load after a deploy — while
 * `supabase_401` / `supabase_403` are plain credential rejections.
 */
const rejectionReasonFor = (
  error: SupabaseAuthErrorInfo,
): 'session_missing' | 'supabase_401' | 'supabase_403' =>
  error.name === 'AuthSessionMissingError'
    ? 'session_missing'
    : error.status === 403
      ? 'supabase_403'
      : 'supabase_401';

/**
 * Privacy-safe telemetry attributes for an auth lookup outcome (#805):
 * the Supabase error's name, status, and machine-readable code only —
 * never the token, and never the error message (the name/status/code
 * classify the failure without carrying any credential material).
 */
const supabaseErrorAttributes = (
  error: SupabaseAuthErrorInfo | null | undefined,
): Record<string, string | number> => ({
  ...(error?.name ? {supabase_error_name: error.name} : {}),
  ...(typeof error?.status === 'number'
    ? {supabase_error_status: error.status}
    : {}),
  ...(error?.code ? {supabase_error_code: error.code} : {}),
});

const lookupAuthUserFromToken = async (
  token: string | null,
  req?: Request,
): Promise<AuthUserLookup> => {
  if (!token) {
    serverLog('warn', 'Auth session rejected', {
      lookup_outcome: 'invalid',
      rejection_reason: 'missing_token',
      ...missingTokenRequestAttributes(req),
    });
    recordHandledFailure('auth_session', 'missing_token');
    return {status: 'invalid'};
  }
  let data: {user: User | null};
  let error: {
    status?: number;
    message?: string;
    name?: string;
    code?: string;
  } | null;
  try {
    const result = await supabase.auth.getUser(token);
    data = result.data;
    error = result.error;
  } catch (error_) {
    // Log the cause (never the token): without it, an auth outage
    // and a network failure are indistinguishable behind the caller's 503.
    logger.warn(
      {err: error_},
      'Supabase getUser threw; auth lookup unavailable',
    );
    serverLog('warn', 'Auth lookup unavailable', {
      lookup_outcome: 'unavailable',
      // A thrown non-AuthError carries none of these fields; the helper's
      // optional reads yield no attributes for it.
      ...supabaseErrorAttributes(error_ as SupabaseAuthErrorInfo),
    });
    return {status: 'unavailable'};
  }
  if (!error && data.user) {
    return {status: 'authenticated', user: data.user};
  }
  if (error && isCredentialRejection(error)) {
    // The #805 telemetry: name WHY the credential was rejected (e.g.
    // session_missing vs a plain 401/403) in the production log pipeline,
    // so one real post-deploy occurrence confirms or kills the
    // refresh-token-reuse hypothesis. Name/status/code only — never the
    // token.
    serverLog('warn', 'Auth session rejected', {
      lookup_outcome: 'invalid',
      rejection_reason: rejectionReasonFor(error),
      ...supabaseErrorAttributes(error),
    });
    recordHandledFailure('auth_session', rejectionReasonFor(error), {
      ...supabaseErrorAttributes(error),
    });
    return {status: 'invalid'};
  }
  logger.warn(
    {status: error?.status, supabaseError: error?.message},
    'Supabase getUser did not return a user; auth lookup unavailable',
  );
  serverLog('warn', 'Auth lookup unavailable', {
    lookup_outcome: 'unavailable',
    rejection_reason: error ? 'supabase_error' : 'no_user_returned',
    ...supabaseErrorAttributes(error),
  });
  return {status: 'unavailable'};
};

export const lookupAuthUserFromRequest = async (
  req: Request,
): Promise<AuthUserLookup> =>
  lookupAuthUserFromToken(extractBearerToken(req), req);

export const getAuthUserFromRequest = async (
  req: Request,
): Promise<User | null> => {
  const lookup = await lookupAuthUserFromRequest(req);
  return lookup.status === 'authenticated' ? lookup.user : null;
};

export const extractSessionTokenFromCookieHeader = (
  cookieHeader: string | undefined,
): string | null => {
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
        return (parsed as {access_token: string}).access_token;
      }
    } catch {
      // Malformed session JSON: no usable credential — the caller maps
      // this to `invalid`, exactly like a rejected token.
      return null;
    }
    return null;
  }
  return null;
};

/**
 * Cookie variant of the bearer lookup for document navigations (#793):
 * browsers never send an Authorization header on a page load, so the
 * SSR routes authenticate from the session cookie instead. The token is
 * validated through the exact same `supabase.auth.getUser(token)` path
 * and tri-state as the bearer lookup, so SSR personalization and the
 * API agree on identity.
 */
export const lookupAuthUserFromCookie = async (
  req: Request,
): Promise<AuthUserLookup> =>
  lookupAuthUserFromToken(
    extractSessionTokenFromCookieHeader(req.headers.cookie),
    req,
  );
