# Production-like Playwright tier (issue #839)

The mocked suite in `../e2e` (Vite build, fixture API) and the live suite in
`../e2e-live` (in-job stack on the QA dataset) never exercise the deployed
server's SSR routes — the blind spot behind #793, where `/recipes` served a
bare HTML fragment (no doctype, no client script) in production while every
e2e test passed. This tier is the as-shipped net: the critical signed-out
paths against an **already-deployed production-like server** (SSR on, real
API). It starts no local stack and mocks nothing.

## Target

| Env var                  | Default                         | Notes                                             |
| ------------------------ | ------------------------------- | ------------------------------------------------- |
| `E2E_PRODLIKE_BASE_URL` | `https://eciperay-next.fly.dev` | The persistent preview app (`fly.preview.toml`)   |

Any deployment with SSR enabled works as a target, including a per-PR review
app (`E2E_PRODLIKE_BASE_URL=https://pr-<n>-spudly-eciperay.fly.dev`), because
`fly.review.toml` enables SSR the same way. Production itself
(`https://www.eciperay.com`) is a valid target for a manual smoke run — the
specs are read-only — but is never a CI default.

```sh
npm run test:e2e:prodlike
E2E_PRODLIKE_BASE_URL=https://pr-123-spudly-eciperay.fly.dev npm run test:e2e:prodlike
```

## Coverage

| Path               | Spec assertion                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `GET /recipes`     | Raw-body document contract: doctype, `<html>`, `#root`, module script bootstrap, SSR header + server-rendered list |
| `/recipes` (browser) | Discover heading and header search render with no uncaught page errors                                          |
| `/recipe/<id>/<slug>` | Same document contract on the raw body, then the page renders signed-out (target discovered from the list)     |
| Header search      | Searching the first listed recipe's title navigates to `?q=` and keeps the recipe visible                          |

## Hygiene

- Signed-out and read-only only: no account, no sign-in attempt, no writes.
  The target may be a shared deployment, so nothing here may mutate data.
- The target's recipes are real data, not fixtures: specs derive what they
  assert (the public recipe to visit, the search term) from what the list
  actually serves, and fail loudly if the target lists no public recipe —
  an empty public catalogue on the preview app is itself a finding.
- CI (`.github/workflows/e2e-prodlike.yml`) runs this tier on pushes to
  master, on demand, and weekly. It is deliberately not a PR gate: on a PR
  it would test the deployed preview (merged master), not the PR's build —
  the mocked and live suites remain the PR gates.
