import {expect, test} from '@playwright/test';

import {
  PROD_SMOKE_CONFIG_REASON,
  documentContractFailures,
  hasProdSmokeAccount,
  searchExpectedTitle,
  searchTerm,
} from './prod.js';

/**
 * Signed-in production smoke (issue #838): the exact contract #793
 * violated was on the SIGNED-IN variant of GET /recipes (the SSR route
 * served a bare fragment to document navigations), and #805's session
 * rejections also only appear for signed-in loads — so this spec fetches
 * the raw document with the smoke account's session cookie, exactly as
 * a browser navigation does, and separately exercises the rendered page.
 * Read-only: no spec here creates, edits, or deletes anything.
 */
test.describe('production smoke, signed in', () => {
  test('the production smoke account is configured', () => {
    // A missing account must fail loudly (and file a bug via the
    // workflow's failure step), never skip silently — see prod.ts.
    expect(hasProdSmokeAccount, PROD_SMOKE_CONFIG_REASON).toBe(true);
  });

  test('signed-in GET /recipes returns a complete HTML document', async ({
    page,
    request,
  }) => {
    test.skip(!hasProdSmokeAccount, PROD_SMOKE_CONFIG_REASON);

    const cookies = await page.context().cookies();
    const cookieHeader = cookies
      .map(cookie => `${cookie.name}=${cookie.value}`)
      .join('; ');
    const response = await request.get('/recipes', {
      headers: {Cookie: cookieHeader},
    });
    expect(response.status()).toBe(200);
    // The signed-in variant is per-user HTML: it must never ride the
    // public cache (the serveRecipesPage contract).
    expect(response.headers()['cache-control'] ?? '').toContain('no-store');
    expect(documentContractFailures(await response.text())).toEqual([]);
  });

  test('the signed-in recipes page renders and search returns results', async ({
    page,
  }) => {
    test.skip(!hasProdSmokeAccount, PROD_SMOKE_CONFIG_REASON);

    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));

    await page.goto('/recipes');
    // The app header always renders (Stephen's standing rule), and its
    // search field is the one search control.
    const search = page.getByRole('textbox', {name: 'Search recipes'});
    await expect(search).toBeVisible({timeout: 15_000});

    await search.fill(searchTerm);
    await search.press('Enter');

    if (searchExpectedTitle !== '') {
      await expect(
        page.getByText(searchExpectedTitle, {exact: true}).first(),
      ).toBeVisible({timeout: 15_000});
    } else {
      // With no pinned title, sanity is: results render at all — at
      // least one recipe link appears for the known term.
      await expect(page.locator('a[href*="/recipe"]').first()).toBeVisible({
        timeout: 15_000,
      });
    }
    expect(pageErrors).toEqual([]);
  });
});
