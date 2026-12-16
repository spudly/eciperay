import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {Session, SupabaseClient} from '@supabase/supabase-js';

import {useAnalytics} from './AnalyticsProvider.js';
import type {AuthContextValue} from './authSubscription.js';
import {subscribeSupabaseAuth} from './authSubscription.js';
import type {LogLevel} from './createAnalytics.js';
import {SupabaseClientProvider} from './SupabaseClientProvider.js';

export {
  createAuthSessionRejectedError,
  isAuthSessionRejectedError,
} from './authSubscription.js';
export type {AuthSessionRejectedError} from './authSubscription.js';

const AuthContext = createContext<AuthContextValue>({
  session: null,
  isLoading: true,
});

export const useAuth = () => useContext(AuthContext);

type AuthProviderProps = {
  /** The Supabase client whose auth session this provider tracks. */
  supabase: SupabaseClient;
  /** Content that can consume the auth session via useAuth. */
  children: React.ReactNode;
  /** Called with the new session when the user becomes authenticated. */
  onAuthenticated?: (session: Session) => Promise<void>;
  /** Called when the user signs out. */
  onSignedOut?: () => Promise<void> | void;
  /**
   * The session resolved before first render, when the host knows
   * it up front (#984: SSR resolves it from the request cookie and
   * the client rehydrates it from the document). When provided —
   * including null for a known signed-out request — the provider
   * starts settled instead of loading, so server-rendered
   * auth-dependent branches match the client's first render. When
   * omitted it starts loading and settles from the subscription,
   * which runs either way and corrects a stale session.
   */
  initialSession?: Session | null;
};

type AuthLog = (
  level: LogLevel,
  message: string,
  attributes?: Record<string, unknown>,
) => void;

const useSupabaseAuth = (
  supabase: SupabaseClient,
  onAuthenticated?: (session: Session) => Promise<void>,
  onSignedOut?: () => Promise<void> | void,
  initialSession?: Session | null,
): AuthContextValue => {
  const [auth, setAuth] = useState<AuthContextValue>(() =>
    initialSession === undefined
      ? {session: null, isLoading: true}
      : {session: initialSession, isLoading: false},
  );
  const analytics = useAnalytics();
  // The subscription is installed once per supabase client; route its
  // logging through a ref so a swapped analytics client (or the noop
  // fallback's fresh instance) never re-runs the subscription effect.
  const logRef = useRef<AuthLog>(analytics.log);
  useEffect(() => {
    logRef.current = analytics.log;
  }, [analytics.log]);

  useEffect(() => {
    return subscribeSupabaseAuth({
      supabase,
      setAuth,
      log: (level, message, attributes) => {
        logRef.current(level, message, attributes);
      },
      onAuthenticated,
      onSignedOut,
    });
  }, [supabase, onAuthenticated, onSignedOut]);

  return auth;
};

export const AuthProvider: React.FC<AuthProviderProps> = ({
  supabase,
  children,
  onAuthenticated,
  onSignedOut,
  initialSession,
}) => {
  const auth = useSupabaseAuth(
    supabase,
    onAuthenticated,
    onSignedOut,
    initialSession,
  );
  return (
    <SupabaseClientProvider client={supabase}>
      <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
    </SupabaseClientProvider>
  );
};
