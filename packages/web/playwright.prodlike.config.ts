import {defineConfig, devices} from '@playwright/test';

/**
 * Production-like Playwright tier (issue #839).
 *
 * The mocked suite (playwright.config.ts) serves a Vite build with a fake
 * API, and the live suite (playwright.live.config.ts) boots an in-job
 * stack — neither exercises the deployed server's SSR routes, which is
 * how #793 shipped: /recipes served a bare HTML fragment in production
 * while every e2e test passed. This tier is the as-shipped net: it runs
 * only against an already-deployed production-like server (SSR on, real
 * API) and never starts a local stack — a local target would defeat its
 * purpose.
 *
 * Target: E2E_PRODLIKE_BASE_URL, defaulting to the persistent preview
 * app (eciperay-next, fly.preview.toml), whose deployment enables SSR
 * exactly like production (fly.toml). Per-PR review apps
 * (pr-<n>-spudly-eciperay.fly.dev, fly.review.toml) can be targeted the
 * same way. Specs are signed-out and read-only: no account, no writes.
 */
const baseURL =
  process.env['E2E_PRODLIKE_BASE_URL']?.trim() ||
  'https://eciperay-next.fly.dev';

export default defineConfig({
  testDir: './e2e-prodlike',
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  timeout: 60_000,
  use: {trace: 'retain-on-failure'},
  projects: [
    {
      name: 'prodlike',
      use: {...devices['Desktop Chrome'], baseURL},
    },
  ],
});
