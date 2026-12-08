import type {Session, SupabaseClient} from '@supabase/supabase-js';

import {restoreSession} from './authSessionRestore.js';
import type {LogLevel} from './createAnalytics.js';

export type AuthContextValue = {session: Session | null; isLoading: boolean};

/**
 * Marks an `onAuthenticated` rejection as a deliberate end of the session: the
 * lifecycle rejected the session's token and its recovery sign-out failed, so
 * no SIGNED_OUT event is coming and AuthProvider must drop the session itself.
 * Lifecycles throw this ONLY for that failed token-rejection recovery. Any
 * other rejection is an ordinary sync failure (e.g. a transient 503 from the
 * sync endpoint): the provider session is still valid, so AuthProvider
 * preserves it and does not run signed-out cleanup; the lifecycle that raised
 * it reports the error.
 */
export type AuthSessionRejectedError = Error & {
  readonly isAuthSessionRejected: true;
};

export const createAuthSessionRejectedError = (
  message: string,
  options?: {cause?: unknown},
): AuthSessionRejectedError => {
  const error = new Error(message, options);
  error.name = 'AuthSessionRejectedError';
  return Object.assign(error, {isAuthSessionRejected: true as const});
};

export const isAuthSessionRejectedError = (error: unknown): boolean =>
  error instanceof Error &&
  (error as {isAuthSessionRejected?: unknown}).isAuthSessionRejected === true;

type AuthLog = (
  level: LogLevel,
  message: string,
  attributes?: Record<string, unknown>,
) => void;

type SubscribeSupabaseAuthOptions = {
  supabase: SupabaseClient;
  setAuth: React.Dispatch<React.SetStateAction<AuthContextValue>>;
  log: AuthLog;
  onAuthenticated?: (session: Session) => Promise<void>;
  onSignedOut?: () => Promise<void> | void;
};

const applyAuthSessionChange = (
  prev: AuthContextValue,
  session: Session | null,
  onSignedOut: (() => Promise<void> | void) | undefined,
  log: AuthLog,
): AuthContextValue => {
  if (prev.session && !session) {
    Promise.resolve(onSignedOut?.()).catch((error: unknown) => {
      log('warn', 'onSignedOut callback failed during sign-out transition', {
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }
  return {...prev, session};
};

type HandleAuthenticatedRejectionArgs = {
  error: unknown;
  session: Session;
  setAuth: SubscribeSupabaseAuthOptions['setAuth'];
  onSignedOut: SubscribeSupabaseAuthOptions['onSignedOut'];
  log: AuthLog;
};

const handleAuthenticatedRejection = ({
  error,
  session,
  setAuth,
  onSignedOut,
  log,
}: HandleAuthenticatedRejectionArgs): void => {
  if (!isAuthSessionRejectedError(error)) {
    // Ordinary sync failure (e.g. a transient 503 during
    // TOKEN_REFRESHED): the provider still holds this valid
    // session, so preserve it and skip signed-out cleanup. The
    // lifecycle reports the error; logging it here keeps it
    // from becoming an unhandled rejection.
    log('warn', 'onAuthenticated rejected: session preserved', {
      error: error instanceof Error ? error.message : String(error),
    });
    return;
  }
  // The lifecycle rejected this session's token and its
  // recovery sign-out itself failed, so no SIGNED_OUT event is
  // coming. Drop the session rather than leaving a stale
  // authenticated state — unless a newer session has since
  // replaced the one that failed.
  setAuth(prev => {
    if (prev.session?.access_token !== session.access_token) {
      return prev;
    }
    return applyAuthSessionChange(prev, null, onSignedOut, log);
  });
};

const invokeOnAuthenticated = (
  session: Session,
  {setAuth, onAuthenticated, onSignedOut, log}: SubscribeSupabaseAuthOptions,
): void => {
  // Invoke the callback inside a try/catch and hand any synchronous
  // throw to the same recovery path as a rejected promise: evaluating
  // `onAuthenticated(session)` as the argument to `Promise.resolve(...)`
  // would let a synchronous throw escape before `.catch` is attached.
  let authenticated: Promise<void> | undefined;
  try {
    authenticated = onAuthenticated?.(session);
  } catch (error) {
    authenticated = Promise.reject(
      error instanceof Error
        ? error
        : new Error('onAuthenticated threw a non-Error value', {
            cause: error,
          }),
    );
  }
  Promise.resolve(authenticated).catch((error: unknown) => {
    handleAuthenticatedRejection({error, session, setAuth, onSignedOut, log});
  });
};

const handleAuthStateChange = (
  session: Session | null,
  options: SubscribeSupabaseAuthOptions,
): void => {
  const {setAuth, onSignedOut, log} = options;
  setAuth(prev => applyAuthSessionChange(prev, session, onSignedOut, log));
  if (session) {
    invokeOnAuthenticated(session, options);
  }
};

export const subscribeSupabaseAuth = (
  options: SubscribeSupabaseAuthOptions,
) => {
  const {supabase} = options;
  restoreSession(options).catch((error: unknown) => {
    options.log('warn', 'session restore failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  });

  const {data: listener} = supabase.auth.onAuthStateChange(
    (_event, session) => {
      handleAuthStateChange(session, options);
    },
  );

  return () => {
    listener.subscription.unsubscribe();
  };
};
