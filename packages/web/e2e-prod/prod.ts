import path from 'node:path';
import {fileURLToPath} from 'node:url';

/**
 * Shared configuration for the production smoke suite (issue #838).
 *
 * The suite runs against the REAL production deployment after a release
 * ships (see .github/workflows/prod-smoke.yml) — never against a preview
 * or the QA dataset. It is read-only by design: it signs in as a
 * dedicated smoke account and only reads pages and search results, so a
 * run can never mutate a real user's data.
 *
 * The activation seam mirrors e2e-live/qa.ts: the authenticated checks
 * need the dedicated production smoke account's credentials as
 * environment variables (PROD_SMOKE_EMAIL / PROD_SMOKE_PASSWORD — GitHub
 * Actions secrets in CI). Unlike the live suite, a missing account here
 * is a FAILURE, not a skip: the whole point of the post-deploy net is
 * that a release is not called done until the signed-in smoke passes,
 * and a suite that silently skips would recreate the silent-pass failure
 * this issue exists to close. prod-auth.spec.ts carries a configuration
 * test that fails with PROD_SMOKE_CONFIG_REASON until the secrets exist.
 */
export const prodSmokeEmail = process.env['PROD_SMOKE_EMAIL'] ?? '';
export const prodSmokePassword = process.env['PROD_SMOKE_PASSWORD'] ?? '';
export const hasProdSmokeAccount =
  prodSmokeEmail !== '' && prodSmokePassword !== '';

export const PROD_SMOKE_CONFIG_REASON =
  'PROD_SMOKE_EMAIL/PROD_SMOKE_PASSWORD are not set: the signed-in ' +
  'production smoke activates once Stephen creates the dedicated ' +
  'production smoke account and stores its credentials as CI secrets ' +
  '(issue #838). Until then this check fails on purpose — a post-deploy ' +
  'smoke that silently skips is the failure mode #838 exists to close.';

/**
 * The search sanity query: a known term must return its known recipes.
 * The defaults are deliberately generic (production always carries
 * public pasta recipes); Stephen can pin an exact term and expected
 * title for a stricter contract via the PROD_SMOKE_SEARCH_TERM /
 * PROD_SMOKE_SEARCH_EXPECTED_TITLE repository variables.
 */
export const searchTerm = process.env['PROD_SMOKE_SEARCH_TERM'] ?? 'pasta';
export const searchExpectedTitle =
  process.env['PROD_SMOKE_SEARCH_EXPECTED_TITLE'] ?? '';

const prodDir = path.dirname(fileURLToPath(import.meta.url));

/** Where auth.setup.ts saves the signed-in session for the prod-auth project. */
export const storageStatePath = path.join(prodDir, '.auth', 'prod.json');

/**
 * The full-document contract #793 violated: the SSR route served a bare
 * fragment — no doctype, no document, and above all no module script
 * tag, so the client bundle never loaded. The app header check pins the
 * other half of that contract (the header, with its search field, is
 * rendered into the document for signed-in and signed-out variants
 * alike). Returns the list of violations; empty means the contract held.
 */
export const documentContractFailures = (body: string): string[] => {
  const failures: string[] = [];
  if (!/^\s*<!doctype html>/iu.test(body)) {
    failures.push('the document does not start with a doctype');
  }
  if (!body.includes('<script')) {
    failures.push('the document carries no client script bootstrap');
  }
  if (!body.includes('Search recipes')) {
    failures.push('the document carries no app header (header search)');
  }
  return failures;
};
