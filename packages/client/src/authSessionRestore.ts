import type {Session, SupabaseClient} from '@supabase/supabase-js';

import type {AuthContextValue} from './authSubscription.js';
import type {LogLevel} from './createAnalytics.js';

// The same tagged-error check AuthProvider and the auth-event path run
// (kept local so this module needs no runtime import from
// authSubscription.js, which imports restoreSession from here).
const isAuthSessionRejectedError = (error: unknown): boolean =>
  error instanceof Error &&
  (error as {isAuthSessionRejected?: unknown}).isAuthSessionRejected === true;

type AuthLog = (
  level: LogLevel,
  message: string,
  attributes?: Record<string, unknown>,
) => void;

export type AuthSessionRestoreOptions = {
  supabase: SupabaseClient;
  setAuth: React.Dispatch<React.SetStateAction<AuthContextValue>>;
  log: AuthLog;
  onAuthenticated?: (session: Session) => Promise<void>;
};

type RestoreResult =
  | {restored: true; session: Session | null}
  | {restored: false};

const attemptSessionRestore = async (
  supabase: SupabaseClient,
  log: AuthLog,
): Promise<RestoreResult> => {
  try {
    const {data, error} = await supabase.auth.getSession();
    if (error) {
      // getSession can RESOLVE with an error (e.g. a failed token
      // refresh during restore) instead of throwing. The session
      // value alone cannot distinguish that from a genuine
      // signed-out state — downstream, a signed-in viewer whose
      // restore failed reads as signed out (#885) — so log the
      // failure path explicitly. The returned session (a
      // still-valid session can accompany the error) is used
      // exactly as before.
      log('warn', 'auth.session_restore_failed', {
        failure: 'returned_error',
        error_name: error.name,
      });
    }
    return {restored: true, session: data.session};
  } catch (error) {
    log('warn', 'auth.session_restore_failed', {
      failure: 'thrown',
      error_name: error instanceof Error ? error.name : 'UnknownError',
    });
    return {restored: false};
  }
};

const authenticateRestoredSession = async (
  restoredSession: Session,
  setAuth: AuthSessionRestoreOptions['setAuth'],
  onAuthenticated: AuthSessionRestoreOptions['onAuthenticated'],
): Promise<void> => {
  try {
    await onAuthenticated?.(restoredSession);
  } catch (error) {
    // Only a failed token-rejection recovery ends the restored session;
    // an ordinary sync failure leaves the still-valid session in place.
    // The drop is guarded by access token, like the auth-event path: a
    // newer session installed by an auth event while the restored
    // session's lifecycle was still in flight must not be cleared by the
    // restored session's late rejection.
    if (isAuthSessionRejectedError(error)) {
      setAuth(prev => {
        if (prev.session?.access_token !== restoredSession.access_token) {
          return prev;
        }
        return {session: null, isLoading: false};
      });
    }
  }
};

export const restoreSession = async (
  options: AuthSessionRestoreOptions,
): Promise<void> => {
  const {supabase, setAuth, log, onAuthenticated} = options;
  const result = await attemptSessionRestore(supabase, log);
  if (!result.restored) {
    setAuth({session: null, isLoading: false});
    return;
  }
  const restoredSession = result.session;
  setAuth({session: restoredSession, isLoading: false});
  if (!restoredSession) {
    return;
  }
  await authenticateRestoredSession(restoredSession, setAuth, onAuthenticated);
};
