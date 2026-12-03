import {createSupabaseClient} from '@eciperay/client';

import {createCookieMirroringStorage} from './authSessionCookieStorage.js';
import {SUPABASE_ANON_KEY, SUPABASE_URL} from './env.js';

export const supabase = createSupabaseClient({
  url: SUPABASE_URL,
  anonKey: SUPABASE_ANON_KEY,
  // localStorage stays the client's store; the adapter dual-writes the
  // session to a cookie so the server can render personalized SSR for
  // /recipes (#793) — see authSessionCookieStorage.ts.
  storage: createCookieMirroringStorage(localStorage),
  detectSessionInUrl: true,
});
