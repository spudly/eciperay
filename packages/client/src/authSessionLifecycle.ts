import type {Session} from '@supabase/supabase-js';

import {
  isInvalidOrExpiredTokenError,
  isNetworkError,
  NETWORK_SYNC_RETRY_DELAY_MS,
  sessionRejectionLogAttributes,
} from './authSessionErrors.js';
import {
  isStaleSessionFailure,
  signOutAfterTokenRejection,
} from './authSessionSignOut.js';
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

type SyncFailureOutcome = 'return' | 'retry';

const handleNetworkSyncFailure = async (
  bindings: AuthSessionLifecycleBindings,
  session: Session,
  error: unknown,
  attempt: number,
): Promise<SyncFailureOutcome> => {
  const {analytics} = bindings;
  if (attempt === 0) {
    // Transient network failure (#344): a single blip during /auth/sync
    // was still reported to PostHog as an exception on the first failure
    // (2026-11-17 production recurrence), even though the session is
    // valid. Retry once after a short delay before reporting anything.
    await new Promise<void>(resolve => {
      setTimeout(resolve, NETWORK_SYNC_RETRY_DELAY_MS);
    });
    if (await isStaleSessionFailure(bindings.supabase, session)) {
      // A newer session signed in during the delay: its own lifecycle
      // call owns the sync — do not retry (or later identify) for this
      // superseded session.
      return 'return';
    }
    return 'retry';
  }
  // Network-level failure (#378), still failing after the retry: the
  // API is unreachable, which says nothing about the session's
  // validity. The sync is retried by the next auth event, so record
  // this as a handled analytics message — not an exception — and
  // resolve. No sign-out, no cleanup.
  analytics.log('warn', 'auth sync failed after one retry: network error', {
    /* c8 ignore next -- isNetworkError returns true only for Error instances, so the String(error) arm is defensive only */
    error: error instanceof Error ? error.message : String(error),
  });
  return 'return';
};

const handleTokenSyncFailure = async (
  bindings: AuthSessionLifecycleBindings,
  session: Session,
  error: unknown,
): Promise<void> => {
  const {analytics} = bindings;
  if (!isInvalidOrExpiredTokenError(error)) {
    // Ordinary sync failure (e.g. a transient 503 while the auth service
    // is unavailable): the session's token was not rejected and the
    // provider session is still valid. Report the failure and rethrow it
    // untagged — AuthProvider preserves the session for untagged
    // rejections and runs no signed-out cleanup.
    analytics.captureException(error);
    throw error;
  }
  if (await isStaleSessionFailure(bindings.supabase, session)) {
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
  analytics.log(
    'warn',
    'auth session rejected: signing out',
    sessionRejectionLogAttributes(error),
  );
  // Token expiry is an expected lifecycle event, not an error: end in
  // the normal signed-out flow instead of surfacing an unhandled
  // rejection. Signing out clears the stored Supabase session, which
  // fires SIGNED_OUT — AuthProvider drops the session and runs
  // onSignedOut, and the route guards return to the signed-out UI.
  // (Supabase ignores the 401 its own logout call gets for an expired
  // token and still removes the local session.)
  await signOutAfterTokenRejection(bindings, session);
};

type SyncFailureContext = {
  bindings: AuthSessionLifecycleBindings;
  session: Session;
  error: unknown;
  attempt: number;
};

const handleSyncFailure = async (
  context: SyncFailureContext,
): Promise<SyncFailureOutcome> => {
  const {bindings, session, error, attempt} = context;
  if (isNetworkError(error)) {
    return handleNetworkSyncFailure(bindings, session, error, attempt);
  }
  await handleTokenSyncFailure(bindings, session, error);
  return 'return';
};

const authenticateSession = async (
  bindings: AuthSessionLifecycleBindings,
  session: Session,
): Promise<void> => {
  const {api, identify} = bindings;
  let retriedSync = false;
  for (let attempt = 0; ; attempt++) {
    try {
      await api.auth.syncUser();
    } catch (error) {
      const outcome = await handleSyncFailure({
        bindings, session, error, attempt,
      });
      if (outcome === 'retry') {
        retriedSync = true;
        continue;
      }
      return;
    }
    break;
  }
  if (
    retriedSync &&
    (await isStaleSessionFailure(bindings.supabase, session))
  ) {
    // The retry succeeded, but a newer session took over while it was in
    // flight: identifying this superseded session would overwrite the newer
    // session's analytics identity.
    return;
  }
  identify(session);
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
  const {analytics} = bindings;

  const onSignedOut = () => {
    analytics.reset();
  };

  const onAuthenticated = async (session: Session) => {
    await authenticateSession(bindings, session);
  };

  return {onAuthenticated, onSignedOut};
};

export {
  createClearStoredSession,
  supabaseAuthStorageKeys,
  type AuthSessionStorage,
} from './authSessionStorage.js';
