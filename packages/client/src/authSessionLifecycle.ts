import type {Session} from '@supabase/supabase-js';

import {createAuthSessionRejectedError} from './AuthProvider.js';
import {
  classifySessionRejection,
  isInvalidOrExpiredTokenError,
  isNetworkError,
  NETWORK_SYNC_RETRY_DELAY_MS,
} from './authSessionErrors.js';
import type {AnalyticsClient} from './createAnalytics.js';

/**
 * The slice of the Supabase client the session lifecycle uses. Hosts pass
 * their full client; the narrow shape keeps the lifecycle testable without
 * a live Supabase project.
 */
export type AuthSessionSupabase = {
  auth: {
    getSession: () => Promise<{
      data: {session: Session | null};
      error: unknown;
    }>;
    signOut: (options: {scope: 'local'}) => Promise<{error: unknown}>;
  };
};

/**
 * Removes the persisted session ONLY if it still belongs to the rejected
 * session, returning true when the persisted state was the rejected
 * session's (keys removed, or nothing tying the storage to another
 * session) and false when a different session now owns the storage.
 * Build one with {@link createClearStoredSession}, or inject a platform
 * implementation directly.
 */
export type ClearStoredSession = (session: Session) => Promise<boolean>;

export type AuthSessionLifecycleBindings = {
  supabase: AuthSessionSupabase;
  api: {auth: {syncUser: () => Promise<unknown>}};
  analytics: Pick<AnalyticsClient, 'reset' | 'captureException' | 'log'>;
  identify: (session: Session) => void;
  clearStoredSession: ClearStoredSession;
};

export type AuthSessionLifecycle = {
  onAuthenticated: (session: Session) => Promise<void>;
  onSignedOut: () => void;
};

/**
 * The auth session lifecycle both hosts run from their AuthProvider: sync
 * the signed-in user with the API, identify them to analytics, and — when
 * the API rejects the session's token — end the session in the normal
 * signed-out flow instead of surfacing an unhandled rejection.
 *
 * One implementation lives here so a fix lands for both hosts at once; the
 * hosts inject only what is genuinely platform-specific (their Supabase
 * client, API client, analytics identity rule, and persisted-session
 * storage clear).
 */
export const createAuthSessionLifecycle = (
  bindings: AuthSessionLifecycleBindings,
): AuthSessionLifecycle => {
  const {supabase, api, analytics, identify, clearStoredSession} = bindings;

  const onSignedOut = () => {
    analytics.reset();
  };

  /**
   * True when the session this lifecycle call was started for is no longer the
   * stored session: AuthProvider starts a fresh onAuthenticated for every auth
   * event, so calls overlap — a refresh can install a newer, valid session while
   * an older token's sync is still in flight. A 401 belonging to the old token
   * must not sign the newer session out. Returns false when the stored session
   * still carries this call's token (or cannot be read, in which case the failure
   * cannot be shown to be stale and is handled as current).
   */
  const isStaleSessionFailure = async (
    session: Session,
  ): Promise<boolean> => {
    // A read that fails — getSession throwing, or returning an error
    // alongside a null session (e.g. a failed refresh, which does not remove
    // the persisted session) — proves nothing about staleness: a returned
    // error must not be read as "already signed out", or recovery is skipped
    // and the rejected session survives. Retry the read once (a transient
    // storage/refresh failure often clears, and a successful retry can still
    // spare a newer session); only if the retry also fails is the failure
    // handled as current, per the contract above.
    const readStoredSession = async (): Promise<Session | null> => {
      const {data, error} = await supabase.auth.getSession();
      if (error) {
        throw error instanceof Error
          ? error
          : new Error('Supabase getSession returned a non-Error failure', {
              cause: error,
            });
      }
      return data.session;
    };
    let storedSession: Session | null;
    try {
      storedSession = await readStoredSession();
    } catch {
      try {
        storedSession = await readStoredSession();
      } catch {
        return false;
      }
    }
    if (!storedSession) {
      // Already signed out (or never persisted): nothing left to sign out.
      return true;
    }
    return storedSession.access_token !== session.access_token;
  };

  /**
   * Ends the current session after its token was rejected. Local scope only: the
   * rejection proves this session's token is dead (and the server can map a
   * transient getUser failure to the same 401), so it must never revoke the
   * user's sessions on other devices.
   *
   * A failed sign-out — a returned `{error}` or a thrown exception, treated
   * identically — is NOT a completed recovery: onSignedOut() alone cannot replace
   * the SIGNED_OUT event AuthProvider never received. Recovery force-clears the
   * persisted session (identity-aware: a replacement session persisted by a
   * concurrent sign-in or refresh is left untouched, and the signed-out cleanup
   * is skipped with it), runs the signed-out cleanup, and then throws an
   * AuthSessionRejectedError so the failure is surfaced instead of resolving as
   * though the signed-out flow had been entered. The tag is the signal
   * AuthProvider uses to drop its in-memory session: it drops the session ONLY
   * for this tagged recovery failure, never for an ordinary sync failure, whose
   * session is still valid.
   */
  const signOutAfterTokenRejection = async (
    session: Session,
  ): Promise<void> => {
    let signOutFailure: unknown = null;
    try {
      const {error} = await supabase.auth.signOut({scope: 'local'});
      if (error) {
        signOutFailure = error;
      }
    } catch (error) {
      signOutFailure = error;
    }
    if (!signOutFailure) {
      return;
    }
    // A clear that itself fails (storage unavailable) still counts as
    // cleared: nothing more can be removed locally, and the sign-out
    // failure below must be surfaced either way.
    let clearedOwnSession = true;
    try {
      clearedOwnSession = await clearStoredSession(session);
    } catch {
      clearedOwnSession = true;
    }
    // AuthProvider consumes the tagged error silently (it only drops the
    // session), so report the sign-out failure here — before the analytics
    // reset, while the failing session's identity is still attached — to keep
    // a failed recovery visible in error tracking. Normal token expiry (a
    // successful sign-out) stays quiet.
    analytics.captureException(signOutFailure);
    if (clearedOwnSession) {
      onSignedOut();
    }
    throw createAuthSessionRejectedError(
      signOutFailure instanceof Error
        ? signOutFailure.message
        : 'Sign-out failed after the session token was rejected',
      {cause: signOutFailure},
    );
  };

  const onAuthenticated = async (session: Session) => {
    let retriedSync = false;
    for (let attempt = 0; ; attempt++) {
      try {
        await api.auth.syncUser();
      } catch (error) {
        if (isNetworkError(error) && attempt === 0) {
          // Transient network failure (#344): a single blip during /auth/sync
          // was still reported to PostHog as an exception on the first failure
          // (2026-11-17 production recurrence), even though the session is
          // valid. Retry once after a short delay before reporting anything.
          await new Promise<void>(resolve => {
            setTimeout(resolve, NETWORK_SYNC_RETRY_DELAY_MS);
          });
          if (await isStaleSessionFailure(session)) {
            // A newer session signed in during the delay: its own lifecycle
            // call owns the sync — do not retry (or later identify) for this
            // superseded session.
            return;
          }
          retriedSync = true;
          continue;
        }
        if (isNetworkError(error)) {
          // Network-level failure (#378), still failing after the retry: the
          // API is unreachable, which says nothing about the session's
          // validity. The sync is retried by the next auth event, so record
          // this as a handled analytics message — not an exception — and
          // resolve. No sign-out, no cleanup.
          analytics.log(
            'warn',
            'auth sync failed after one retry: network error',
            {
              /* c8 ignore next -- isNetworkError returns true only for Error instances, so the String(error) arm is defensive only */
              error: error instanceof Error ? error.message : String(error),
            },
          );
          return;
        }
        if (!isInvalidOrExpiredTokenError(error)) {
          // Ordinary sync failure (e.g. a transient 503 while the auth service
          // is unavailable): the session's token was not rejected and the
          // provider session is still valid. Report the failure and rethrow it
          // untagged — AuthProvider preserves the session for untagged
          // rejections and runs no signed-out cleanup.
          analytics.captureException(error);
          throw error;
        }
        if (await isStaleSessionFailure(session)) {
          // The 401 belongs to a superseded token; the current session is a
          // different (newer) one whose own lifecycle call handles it. Ignore
          // the obsolete failure instead of signing the new session out.
          return;
        }
        // Telemetry for the #805 investigation: record WHY this session
        // was rejected before it is wiped, so the next post-deploy
        // sign-out names its cause. Classified reason + API status/code
        // only — never the token or any credential — and logged (not
        // captured as an exception) because a rejection is an expected
        // lifecycle event. The server-side lookup logs the underlying
        // Supabase error name/status for the same rejection.
        const rejection = classifySessionRejection(error);
        analytics.log('warn', 'auth session rejected: signing out', {
          rejection_reason: rejection.reason,
          ...(rejection.status !== undefined
            ? {api_status: rejection.status}
            : {}),
          ...(rejection.errorCode !== undefined
            ? {api_error_code: rejection.errorCode}
            : {}),
        });
        // Token expiry is an expected lifecycle event, not an error: end in
        // the normal signed-out flow instead of surfacing an unhandled
        // rejection. Signing out clears the stored Supabase session, which
        // fires SIGNED_OUT — AuthProvider drops the session and runs
        // onSignedOut, and the route guards return to the signed-out UI.
        // (Supabase ignores the 401 its own logout call gets for an expired
        // token and still removes the local session.)
        await signOutAfterTokenRejection(session);
        return;
      }
      break;
    }
    if (retriedSync && (await isStaleSessionFailure(session))) {
      // The retry succeeded, but a newer session took over while it was in
      // flight: identifying this superseded session would overwrite the newer
      // session's analytics identity.
      return;
    }
    identify(session);
  };

  return {onAuthenticated, onSignedOut};
};


export {
  createClearStoredSession,
  supabaseAuthStorageKeys,
  type AuthSessionStorage,
} from './authSessionStorage.js';
