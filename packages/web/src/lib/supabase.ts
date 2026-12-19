import {createSupabaseClient} from '@eciperay/client';
import type {SupabaseClient} from '@supabase/supabase-js';

import {
  createCookieMirroringStorage,
  createLazyLocalStorage,
} from './authSessionCookieStorage.js';
import {SUPABASE_ANON_KEY, SUPABASE_URL} from './env.js';

let client: SupabaseClient | undefined;

const getClient = (): SupabaseClient => {
  client ??= createSupabaseClient({
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
    // localStorage stays the client's store; the adapter dual-writes the
    // session to a cookie so the server can render personalized SSR for
    // /recipes (#793) — see authSessionCookieStorage.ts. The storage
    // resolves lazily so importing this module never evaluates browser
    // globals (#984): the SSR bundle loads this graph in Node, where
    // this singleton is inert and the tree renders with the injected
    // server client instead.
    storage: createCookieMirroringStorage(createLazyLocalStorage()),
    detectSessionInUrl: true,
  });
  return client;
};

// The client is constructed on first actual use, not at import (#1315):
// supabase-js throws 'supabaseUrl is required' when the URL is empty, so
// evaluating a module-level singleton killed any import graph that merely
// reaches this module — notably web Storybook, whose Chromatic build
// supplies no VITE_SUPABASE_* values and failed verification when
// Chromatic loaded the published bundle to extract stories. The proxy
// forwards every property access to the real client, constructing it
// (once) at that point, so existing call sites such as
// `supabase.auth.getSession()` keep working unchanged.
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, property) {
    // A thenable check (await / Promise.resolve / inspection) must not
    // construct the client: the real client has no `then`, and merely
    // probing the export is not a use. Symbol probes likewise stay inert
    // until the client exists.
    if (property === 'then' || typeof property === 'symbol') {
      return client ? Reflect.get(client, property, client) : undefined;
    }
    const resolved = getClient();
    const value: unknown = Reflect.get(resolved, property, resolved);
    return typeof value === 'function' ? value.bind(resolved) : value;
  },
  set(_target, property, value) {
    return Reflect.set(getClient(), property, value);
  },
  has(_target, property) {
    return Reflect.has(getClient(), property);
  },
  ownKeys() {
    return Reflect.ownKeys(getClient());
  },
  getOwnPropertyDescriptor(_target, property) {
    const descriptor = Reflect.getOwnPropertyDescriptor(
      getClient(),
      property,
    );
    return descriptor ? {...descriptor, configurable: true} : undefined;
  },
});
