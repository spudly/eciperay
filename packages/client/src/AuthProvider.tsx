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
  supabase: SupabaseClient;
  children: React.ReactNode;
  onAuthenticated?: (session: Session) => Promise<void>;
  onSignedOut?: () => Promise<void> | void;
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

export const AuthProvider = ({
  supabase,
  children,
  onAuthenticated,
  onSignedOut,
}: AuthProviderProps) => {
  const auth = useSupabaseAuth(supabase, onAuthenticated, onSignedOut);
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
};
