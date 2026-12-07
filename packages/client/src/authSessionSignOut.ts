import type {Session} from '@supabase/supabase-js';

import {createAuthSessionRejectedError} from './AuthProvider.js';
import type {
  AuthSessionLifecycleBindings,
  AuthSessionSupabase,
} from './authSessionLifecycle.js';

const readStoredSession = async (
  supabase: AuthSessionSupabase,
): Promise<Session | null> => {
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

/**
 * True when the session this lifecycle call was started for is no longer the
 * stored session: AuthProvider starts a fresh onAuthenticated for every auth
 * event, so calls overlap — a refresh can install a newer, valid session while
 * an older token's sync is still in flight. A 401 belonging to the old token
 * must not sign the newer session out. Returns false when the stored session
 * still carries this call's token (or cannot be read, in which case the failure
 * cannot be shown to be stale and is handled as current).
 */
export const isStaleSessionFailure = async (
  supabase: AuthSessionSupabase,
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
  let storedSession: Session | null;
  try {
    storedSession = await readStoredSession(supabase);
  } catch {
    try {
      storedSession = await readStoredSession(supabase);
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

const attemptLocalSignOut = async (
  supabase: AuthSessionSupabase,
): Promise<unknown> => {
  try {
    const {error} = await supabase.auth.signOut({scope: 'local'});
    return error;
  } catch (error) {
    return error;
  }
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
export const signOutAfterTokenRejection = async (
  bindings: AuthSessionLifecycleBindings,
  session: Session,
): Promise<void> => {
  const {supabase, analytics, clearStoredSession} = bindings;
  const signOutFailure = await attemptLocalSignOut(supabase);
  if (!signOutFailure) {
    return;
  }
  // A clear that itself fails (storage unavailable) still counts as
  // cleared: nothing more can be removed locally, and the sign-out
  // failure below must be surfaced either way.
  const clearedOwnSession = await clearStoredSession(session).catch(
    () => true,
  );
  // AuthProvider consumes the tagged error silently (it only drops the
  // session), so report the sign-out failure here — before the analytics
  // reset, while the failing session's identity is still attached — to keep
  // a failed recovery visible in error tracking. Normal token expiry (a
  // successful sign-out) stays quiet.
  analytics.captureException(signOutFailure);
  if (clearedOwnSession) {
    analytics.reset();
  }
  throw createAuthSessionRejectedError(
    signOutFailure instanceof Error
      ? signOutFailure.message
      : 'Sign-out failed after the session token was rejected',
    {cause: signOutFailure},
  );
};
