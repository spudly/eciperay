import {mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';

import {expect, test as setup} from '@playwright/test';

import {
  PROD_SMOKE_CONFIG_REASON,
  hasProdSmokeAccount,
  prodSmokeEmail,
  prodSmokePassword,
  storageStatePath,
} from './prod.js';

/**
 * Signs in as the dedicated production smoke account and saves the
 * session as storageState for the prod-auth project (issue #838), the
 * same pattern as e2e-live/auth.setup.ts. The account is read-only in
 * practice: the smoke specs never create, edit, or delete anything.
 *
 * When the account does not exist yet (no credential secrets), this
 * writes an empty storageState and returns — prod-auth.spec.ts then
 * fails its configuration test with PROD_SMOKE_CONFIG_REASON, so the
 * missing account is a loud failure, never a silent skip.
 */
setup('authenticate as the production smoke account', async ({page}) => {
  mkdirSync(path.dirname(storageStatePath), {recursive: true});

  if (!hasProdSmokeAccount) {
    writeFileSync(storageStatePath, JSON.stringify({cookies: [], origins: []}));
    console.log(`auth.setup: ${PROD_SMOKE_CONFIG_REASON}`);
    return;
  }

  await page.goto('/login');
  await page.getByLabel('Email').fill(prodSmokeEmail);
  await page
    .getByLabel('Password', {exact: true})
    .fill(prodSmokePassword);
  await page.getByRole('button', {name: 'Sign In'}).click();

  // A successful sign-in leaves /login for the signed-in app.
  await expect(page).not.toHaveURL(/\/login$/, {timeout: 15_000});

  await page.context().storageState({path: storageStatePath});
});
