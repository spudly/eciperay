import {createSupabaseClient} from '@eciperay/client';

import {
  createCookieMirroringStorage,
  createLazyLocalStorage,
} from './authSessionCookieStorage.js';
import {SUPABASE_ANON_KEY, SUPABASE_URL} from './env.js';

export const supabase = createSupabaseClient({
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
