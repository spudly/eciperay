import {defineConfig, devices} from '@playwright/test';

import {storageStatePath} from './e2e-prod/prod.js';

/**
 * Production smoke suite (issue #838): runs against the REAL production
 * deployment (https://www.eciperay.com by default) after a production
 * release completes — see .github/workflows/prod-smoke.yml, which the
 * Release workflow calls after its deploy jobs. There is deliberately
 * no webServer and no in-job build: the artifact under test is the
 * shipped deployment itself, which is the layer every Dec 2026
 * production bug (#793, #805, #822, #826) escaped to.
 *
 * Two projects: prod-public (signed-out document + search contracts,
 * always runs) and prod-auth (the signed-in contracts, behind the
 * setup project that signs in as the dedicated production smoke
 * account — see e2e-prod/prod.ts for why a missing account fails
 * instead of skipping).
 */
const baseURL =
  process.env['PROD_SMOKE_BASE_URL'] ?? 'https://www.eciperay.com';

export default defineConfig({
  testDir: './e2e-prod',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  timeout: 60_000,
  use: {trace: 'retain-on-failure'},
  projects: [
    {
      name: 'setup',
      testMatch: 'auth.setup.ts',
      // No trace for the setup project: it types the smoke account
      // password, and failure traces are uploaded as workflow
      // artifacts on a public repo (same rule as the live suite).
      use: {...devices['Desktop Chrome'], baseURL, trace: 'off'},
    },
    {
      name: 'prod-public',
      testMatch: 'prod-smoke.spec.ts',
      use: {...devices['Desktop Chrome'], baseURL},
    },
    {
      name: 'prod-auth',
      dependencies: ['setup'],
      testMatch: 'prod-auth.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        baseURL,
        storageState: storageStatePath,
      },
    },
  ],
});
