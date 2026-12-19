import type {SupabaseClient} from '@supabase/supabase-js';
import {render, renderHook} from '@testing-library/react';
import React from 'react';

import {
  SupabaseClientProvider,
  useSupabaseClient,
} from './SupabaseClientProvider.js';

const Probe = () => {
  useSupabaseClient();
  return null;
};

describe('SupabaseClientProvider', () => {
  test('useSupabaseClient returns the provided client inside the provider', () => {
    const client = {auth: {}} as unknown as SupabaseClient;
    const wrapper = ({children}: {children: React.ReactNode}) => (
      <SupabaseClientProvider client={client}>{children}</SupabaseClientProvider>
    );
    const {result} = renderHook(() => useSupabaseClient(), {wrapper});
    expect(result.current).toBe(client);
  });

  test('useSupabaseClient throws outside the provider', () => {
    expect(() => render(<Probe />)).toThrow(
      'useSupabaseClient must be used within a SupabaseClientProvider',
    );
  });
});
