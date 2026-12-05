# Production verification (issue #838)

Two nets catch what every pre-merge layer missed in Dec 2026 (#793,
#805, #822, #826 — in each case the first real user of the shipped
build was Stephen): a post-deploy smoke suite, and counting/alerting
on handled failures.

## Post-deploy smoke suite

`.github/workflows/prod-smoke.yml`, called by the Release workflow
after its deploy jobs (and runnable via workflow_dispatch). A release
is not called done until this workflow is green.

- **Web** (`packages/web/playwright.prod.config.ts`, specs in
  `packages/web/e2e-prod/`), against https://www.eciperay.com:
  - Signed-in `GET /recipes` returns a complete HTML document —
    doctype, client script bootstrap, and the app header — fetched raw
    with the smoke account's session cookie, exactly as a browser
    navigation loads it (the #793 contract), plus the signed-in
    variant's `no-store` cache header.
  - The signed-in recipes page renders with no uncaught page errors.
  - A search sanity query (public API) returns sane results for a
    known term.
- **Android** (Maestro flows `packages/app/e2e/maestro/05-prod-sign-in.yaml`
  and `06-prod-launch.yaml`): the release build — `assembleRelease`
  wired to the production API, **not** the fixture build, whose stub
  session cannot catch the #822 failure class — launches to the
  sign-in screen on an emulator, then signs in as the smoke account
  and loads the Recipes screen.

The suite is read-only: it never creates, edits, or deletes data.

Failures are never silent: the workflow run stays red, and each job's
failure step files or comments a bug issue labeled `prod-smoke` (one
open issue per job; repeats comment instead of duplicating — see
`.github/actions/report-prod-smoke-failure`).

### Setup Stephen must complete (one time)

The signed-in checks need a dedicated production smoke account —
signing in against production cannot use the QA-dataset account:

1. Create a production account for smoke use only (a normal sign-up;
   it is only ever read through).
2. Store its credentials as repository secrets `PROD_SMOKE_EMAIL` /
   `PROD_SMOKE_PASSWORD`.
3. Optionally pin the search contract with repository variables
   `PROD_SMOKE_SEARCH_TERM` / `PROD_SMOKE_SEARCH_EXPECTED_TITLE`
   (defaults: term `pasta`, no pinned title).

Until the secrets exist, the signed-in checks **fail on purpose**
(with the reason above) rather than skipping — a smoke suite that
silently skips is the failure mode #838 exists to close.

## Handled-failure counting

Best-effort paths fail by design, so their failures used to exist only
as assorted warning lines. They now also emit one uniform line to the
PostHog log pipeline (`Handled failure`, via
`recordHandledFailure` in `packages/server/src/lib/handledFailures.ts`)
with stable attributes:

- `handled_failure: true`
- `failure_kind`: `auto_recipe_image` | `auth_session` |
  `recipe_image_generation` | `recipe_import`
- `failure_signature`: the error class (+ numeric status when the
  error carries one), the classified auth rejection reason, or the
  import failure class — classification only, never tokens, URLs
  beyond a host, or user content.

Covered sites: auto recipe image generation (#826), explicit recipe
image generation, auth session rejections (#805), and URL-import
fetch/parse failures.

### Daily triage queries

The daily eciperay-feedback-triage report runs these HogQL queries
against PostHog Logs for the previous day and reports **any nonzero
count, and any signature not seen before**, filing/commenting issues
per its existing dedupe rules:

```sql
-- Failures per kind for the day
SELECT
  attributes['failure_kind'] AS kind,
  count() AS failures
FROM logs
WHERE body = 'Handled failure'
  AND timestamp >= toStartOfDay(now() - INTERVAL 1 DAY)
  AND timestamp < toStartOfDay(now())
GROUP BY kind
ORDER BY failures DESC
```

```sql
-- Signatures per kind for the day (diff against prior days for "new")
SELECT
  attributes['failure_kind'] AS kind,
  attributes['failure_signature'] AS signature,
  count() AS failures
FROM logs
WHERE body = 'Handled failure'
  AND timestamp >= toStartOfDay(now() - INTERVAL 1 DAY)
  AND timestamp < toStartOfDay(now())
GROUP BY kind, signature
ORDER BY kind, failures DESC
```

Acceptance check: a day with image-generation failures (kind
`auto_recipe_image` or `recipe_image_generation`, count > 0) appears
in the triage report without a human noticing first.
