import type {Request} from 'express';
import type {User} from '@supabase/supabase-js';

import {supabase} from '../supabase.js';

import {logger} from './logger.js';

export const extractBearerToken = (req: Request): string | null => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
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

export const lookupAuthUserFromToken = async (
  token: string | null,
): Promise<AuthUserLookup> => {
  if (!token) {
    return {status: 'invalid'};
  }
  let data: {user: User | null};
  let error: {status?: number; message?: string; name?: string} | null;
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
    return {status: 'unavailable'};
  }
  if (!error && data.user) {
    return {status: 'authenticated', user: data.user};
  }
  if (error && isCredentialRejection(error)) {
    return {status: 'invalid'};
  }
  logger.warn(
    {status: error?.status, supabaseError: error?.message},
    'Supabase getUser did not return a user; auth lookup unavailable',
  );
  return {status: 'unavailable'};
};

export const lookupAuthUserFromRequest = async (
  req: Request,
): Promise<AuthUserLookup> => lookupAuthUserFromToken(extractBearerToken(req));

export const getAuthUserFromRequest = async (
  req: Request,
): Promise<User | null> => {
  const lookup = await lookupAuthUserFromRequest(req);
  return lookup.status === 'authenticated' ? lookup.user : null;
};

/**
 * The session cookie the web client dual-writes alongside its
 * localStorage session (#793, packages/web authSessionCookieStorage):
 * the cookie's name is the Supabase storage key itself,
 * `sb-<project-ref>-auth-token` (never the `-user` companion), and its
 * value is the stored session JSON, percent-encoded by the writer.
 */
const AUTH_SESSION_COOKIE_KEY = /^sb-.+-auth-token$/;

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
  );
