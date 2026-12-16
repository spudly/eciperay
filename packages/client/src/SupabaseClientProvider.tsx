import type {SupabaseClient} from '@supabase/supabase-js';
import React, {createContext, useContext} from 'react';

const SupabaseClientContext = createContext<SupabaseClient | null>(null);

type SupabaseClientProviderProps = {
  /** The Supabase client provided to descendants through context. */
  client: SupabaseClient;
  /** Content that can consume the client via useSupabaseClient. */
  children: React.ReactNode;
};

/**
 * Provides the host's Supabase client through context (#984): each
 * host constructs its environment-specific client at bootstrap (the
 * browser client on web, a server instance during SSR) and shared
 * pages consume it through useSupabaseClient, so page code never
 * imports a host's client singleton — importing the web singleton
 * at module load is what dragged browser storage evaluation into
 * the server bundle.
 */
export const SupabaseClientProvider: React.FC<
  SupabaseClientProviderProps
> = ({client, children}) => (
  <SupabaseClientContext.Provider value={client}>
    {children}
  </SupabaseClientContext.Provider>
);

export const useSupabaseClient = (): SupabaseClient => {
  const client = useContext(SupabaseClientContext);
  if (!client) {
    throw new Error(
      'useSupabaseClient must be used within a SupabaseClientProvider',
    );
  }
  return client;
};
