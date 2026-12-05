import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {Session, SupabaseClient} from '@supabase/supabase-js';

import {useAnalytics} from './AnalyticsProvider.js';
import type {LogLevel} from './createAnalytics.js';

type AuthContextValue = {session: Session | null; isLoading: boolean};

const AuthContext = createContext<AuthContextValue>({
  session: null,
  isLoading: true,
});

export const useAuth = () => useContext(AuthContext);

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

type AuthProviderProps = {
  supabase: SupabaseClient;
  children: React.ReactNode;
  onAuthenticated?: (session: Session) => Promise<void>;
  onSignedOut?: () => Promise<void> | void;
};

const applyAuthSessionChange = (
  prev: AuthContextValue,
  session: Session | null,
  onSignedOut?: () => Promise<void> | void,
): AuthContextValue => {
  if (prev.session && !session) {
    void onSignedOut?.();
  }
  return {...prev, session};
};

type AuthLog = (
  level: LogLevel,
  message: string,
  attributes?: Record<string, unknown>,
) => void;

const subscribeSupabaseAuth = (
  supabase: SupabaseClient,
  setAuth: React.Dispatch<React.SetStateAction<AuthContextValue>>,
  log: AuthLog,
  onAuthenticated?: (session: Session) => Promise<void>,
  onSignedOut?: () => Promise<void> | void,
) => {
  void (async () => {
    let restoredSession: Session | null;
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
      restoredSession = data.session;
    } catch (error) {
      log('warn', 'auth.session_restore_failed', {
        failure: 'thrown',
        error_name: error instanceof Error ? error.name : 'UnknownError',
      });
      setAuth({session: null, isLoading: false});
      return;
    }
    setAuth({session: restoredSession, isLoading: false});
    if (!restoredSession) {
      return;
    }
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
  })();

  const {data: listener} = supabase.auth.onAuthStateChange(
    (_event, session) => {
      setAuth(prev => applyAuthSessionChange(prev, session, onSignedOut));
      if (session) {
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
        void Promise.resolve(authenticated).catch((error: unknown) => {
            if (!isAuthSessionRejectedError(error)) {
              // Ordinary sync failure (e.g. a transient 503 during
              // TOKEN_REFRESHED): the provider still holds this valid
              // session, so preserve it and skip signed-out cleanup. The
              // lifecycle reports the error; swallowing it here keeps it
              // from becoming an unhandled rejection.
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
              return applyAuthSessionChange(prev, null, onSignedOut);
            });
          },
        );
      }
    },
  );

  return () => {
    listener.subscription.unsubscribe();
  };
};

const useSupabaseAuth = (
  supabase: SupabaseClient,
  onAuthenticated?: (session: Session) => Promise<void>,
  onSignedOut?: () => Promise<void> | void,
): AuthContextValue => {
  const [auth, setAuth] = useState<AuthContextValue>({
    session: null,
    isLoading: true,
  });
  const analytics = useAnalytics();
  // The subscription is installed once per supabase client; route its
  // logging through a ref so a swapped analytics client (or the noop
  // fallback's fresh instance) never re-runs the subscription effect.
  const logRef = useRef<AuthLog>(analytics.log);
  useEffect(() => {
    logRef.current = analytics.log;
  }, [analytics.log]);

  useEffect(() => {
    return subscribeSupabaseAuth(
      supabase,
      setAuth,
      (level, message, attributes) => {
        logRef.current(level, message, attributes);
      },
      onAuthenticated,
      onSignedOut,
    );
  }, [supabase, onAuthenticated, onSignedOut]);

  return auth;
};

export const AuthProvider = ({
  supabase,
  children,
  onAuthenticated,
  onSignedOut,
}: AuthProviderProps) => {
  const auth = useSupabaseAuth(supabase, onAuthenticated, onSignedOut);
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
};
