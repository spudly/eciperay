import {expect, test} from '@playwright/test';

import {QA_SKIP_REASON, hasQaAccount, signOutStatePath} from './qa.js';

/**
 * Sign-out against the real backend (issue #233), isolated from the shared
 * session in two deliberate ways:
 *
 * - It consumes the DEDICATED session auth.setup.ts saves for it
 *   (signOutStatePath), never the shared storageState the other live-auth specs
 *   reuse. The app's Sign Out calls Supabase signOut with the default global
 *   scope, which revokes every session for the user — when this test ran on the
 *   shared session (it originally lived in auth.spec.ts), every spec after it
 *   failed signed-out.
 * - The filename sorts after every other live-auth spec (the project runs
 *   workers: 1 in file order), so even the global revocation lands when nothing
 *   else still needs a session.
 */
test.use({storageState: signOutStatePath});
test.skip(!hasQaAccount, QA_SKIP_REASON);

test('sign out returns to a signed-out state', async ({page}) => {
  await page.goto('/profile');
  await page.getByRole('button', {name: 'Sign Out'}).click();

  // Sign Out is asynchronous: handleSignOut awaits the (global-scope)
  // Supabase signOut — which is also what removes the persisted session —
  // and only then navigates to /login. Wait for that signed-out state
  // before re-navigating (#711): a goto issued while sign-out is still in
  // flight destroys the page before the stored session is removed, and
  // the next load restores it, leaving the app signed in.
  await expect(page).toHaveURL(/\/login$/, {timeout: 15_000});
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Object.keys(window.localStorage).some(k =>
            k.endsWith('-auth-token'),
          ),
        ),
      {timeout: 15_000},
    )
    .toBe(false);

  // Signed-out: an authenticated route bounces to /login again.
  // (/recipes is the public unified browse now, #622, so it no longer bounces.)
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login$/, {timeout: 15_000});
});
