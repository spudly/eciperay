import {
  createAuthSessionLifecycle,
  createClearStoredSession,
  supabaseAuthStorageKeys,
  type AuthSessionStorage,
} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';

import {analytics, identifyAnalyticsUserIfConsented} from './analytics.js';
import {eciperay} from './api.js';
import {
  clearAuthSessionCookie,
  isSupabaseAuthTokenKey,
} from './authSessionCookieStorage.js';
import {SUPABASE_URL} from './env.js';
import {supabase} from './supabase.js';

/**
 * Thin platform binding over the shared lifecycle in @eciperay/client:
 * web storage is localStorage, and the persisted-session clear is scoped
 * to this project's own Supabase keys (derived from the configured URL)
 * so another project's session on the same origin is never touched.
 */
export const authSessionStorage: AuthSessionStorage = {
  getAllKeys: async () => Object.keys(localStorage),
  getItem: async key => localStorage.getItem(key),
  removeMany: async keys => {
    for (const key of keys) {
      localStorage.removeItem(key);
      // The fallback clear bypasses the supabase storage adapter, so it
      // must expire the mirrored session cookie itself (#793) — a
      // surviving cookie would keep the server rendering the signed-in
      // SSR variant for a signed-out user.
      if (isSupabaseAuthTokenKey(key)) {
        clearAuthSessionCookie(key);
      }
    }
  },
};

const clearStoredSession = createClearStoredSession(
  authSessionStorage,
  supabaseAuthStorageKeys(SUPABASE_URL),
);

export const {onAuthenticated, onSignedOut} = createAuthSessionLifecycle({
  supabase,
  api: eciperay,
  analytics,
  identify: identifyAnalyticsUserIfConsented,
  clearStoredSession,
});

/**
 * The user-initiated sign-out ProfilePage runs (#711). Default (global)
 * scope, so every session for the user is revoked server-side.
 *
 * gotrue's signOut removes the persisted local session only on its success
 * path: when the session read or the server logout call returns an error
 * (anything other than a 401/403/404 from the logout endpoint), it returns
 * that error WITHOUT removing the stored session and without firing
 * SIGNED_OUT — so a caller that ignores the result (as ProfilePage did)
 * navigates to /login while the session still sits in localStorage, and
 * the next page load silently restores it: the user is signed back in.
 * On any sign-out failure this force-clears the persisted session for the
 * session that was current when sign-out began (identity-aware: a
 * replacement session persisted in the meantime is spared), so the
 * signed-out state survives a reload even when the server call did not
 * complete. The failure itself is not rethrown: the user's intent is to be
 * signed out, and the local state now matches that intent.
 */
export const signOut = async (): Promise<void> => {
  let session: Session | null = null;
  try {
    const {data} = await supabase.auth.getSession();
    session = data.session;
  } catch {
    session = null;
  }
  let signOutFailure: unknown = null;
  try {
    const {error} = await supabase.auth.signOut();
    signOutFailure = error;
  } catch (error) {
    signOutFailure = error;
  }
  if (signOutFailure && session) {
    await clearStoredSession(session);
  }
};
