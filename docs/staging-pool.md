# Staging pool — signed-in preview screenshots (#979)

Per-PR review apps (`fly.review.toml`, `.github/workflows/fly-review.yml`) give
every PR a new ephemeral hostname, so no browser session or saved login carries
to the next PR — signed-in screenshots of preview environments were waived on
2026-12-02 for exactly that reason. The staging pool is the fix: three
**persistent** Fly apps with stable hostnames, so the browser stays signed in as
the QA account per slot and signed-in Before/After captures run unattended as
part of the normal PR loop.

| Slot | App                | Hostname                           |
| ---- | ------------------ | ---------------------------------- |
| 1    | `eciperay-stage-1` | `https://eciperay-stage-1.fly.dev` |
| 2    | `eciperay-stage-2` | `https://eciperay-stage-2.fly.dev` |
| 3    | `eciperay-stage-3` | `https://eciperay-stage-3.fly.dev` |

Pool apps run against the Supabase QA dataset — the same five `PREVIEW_*`
repository secrets as the review apps and the persistent preview
(`eciperay-next`) — and **never** production data. The QA password is never a
GitHub secret: the signed-in session lives in the browser per slot, which is the
pool's advantage over a CI-job capture pipeline. Sign in once per slot from the
QA credentials file (`~/.config/eciperay-qa/credentials`); refresh only when
that slot's session expires.

> Status: tranche 1 (this document, `fly.stage.toml`, and
> `scripts/stagingPool.ts`) is repo-side only. The Fly apps are not yet
> provisioned, no proof run has happened, and the 2026-12-02 signed-in
> screenshot waiver is **not** retired — it retires only after a proof run
> succeeds end-to-end on a real PR.

## Inventory

Pool discipline mirrors the worktree pool: no slot is used without a claim, and
no pool app is created outside the inventory. The inventory is a JSON file
recording each slot's `app`, `status` (`free` / `in_use`), `branch`, `pr`, and
`claimed_at`. It lives beside the repo-manager's `worktree-pool.json`:

```text
~/workspace/goals/github-project-management-eciperay-memorize-design-system/hidden_files/staging-pool.json
```

Claims and releases go through `scripts/stagingPoolCli.ts` (npm script
`staging-pool`; pool logic in `scripts/stagingPool.ts`, inventory I/O in
`scripts/stagingPoolInventory.ts`), which writes the inventory atomically (temp
file + rename), so a crashed run never leaves a torn file:

```sh
# Create the inventory (no-op when it already exists)
npm run staging-pool -- init --inventory <path-to-staging-pool.json>

# Show the pool
npm run staging-pool -- list --inventory <path-to-staging-pool.json>

# Claim the first free slot, or a specific one with --slot <n>
npm run staging-pool -- claim --inventory <path-to-staging-pool.json> \
  --branch <pr-branch> --pr <pr-number> [--slot <n>]

# Release by slot or by app
npm run staging-pool -- release --inventory <path-to-staging-pool.json> \
  --slot <n>
npm run staging-pool -- release --inventory <path-to-staging-pool.json> \
  --app eciperay-stage-<n>
```

A claim fails when the requested slot is busy or no slot is free — it never
takes a slot over. A release fails for a slot that is not in use.

## Capture flow

1. **Claim** a free slot for the PR branch (above). Record the claim in the PR's
   state notes like any other loop state.
2. **Deploy** the PR branch to the claimed slot. `fly.stage.toml` mirrors
   `fly.review.toml`; the `--app` flag names the slot (the `app` value in the
   file is a placeholder, the same pattern the review workflow uses):

   ```sh
   flyctl deploy --remote-only --config fly.stage.toml \
     --app eciperay-stage-<n> \
     --build-arg "VITE_API_BASE_URL=/api" \
     --build-arg "VITE_SUPABASE_URL=<PREVIEW_VITE_SUPABASE_URL value>" \
     --build-arg "VITE_SUPABASE_ANON_KEY=<PREVIEW_VITE_SUPABASE_ANON_KEY value>" \
     # …remaining build args mirror .github/workflows/fly-review.yml…
   ```

   Runtime secrets on each slot are set once at provisioning from the same
   `PREVIEW_*` values the review workflow passes (`DATABASE_URL`,
   `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, plus the shared runtime keys the
   review apps receive), staged with `flyctl secrets set --stage` so machines do
   not boot against the old image.

3. **Health check**: poll `https://eciperay-stage-<n>.fly.dev/api/health` until
   it returns 200 (pool machines scale to zero and cold-start slowly; allow up
   to ~3 minutes, as in `fly-review.yml`). A slot that never serves is not
   captured from — diagnose the deploy instead.
4. **Capture** in the browser against the slot's stable hostname, signed in as
   the QA account (see above). Attach the Before/After pair to the PR. For
   Before captures, deploy the PR's base branch to the slot first and capture,
   then deploy the PR branch and capture After — same slot sequentially, or a
   second claimed slot in parallel.
5. **Release** the slot as soon as its captures are attached, even when the PR
   loop continues — the slot is a capture resource, not a PR resource.

## Remaining tranches

- Provision `eciperay-stage-1/2/3` once (org-level `FLY_API_TOKEN`, the same
  token the review-app workflow uses) and set their runtime secrets.
- Proof run on a real PR: claim → deploy → signed-in capture → attach → release.
- Only after the proof run: retire the 2026-12-02 waiver (AGENTS.md and the
  repo-manager cron bodies), making signed-in captures required again.
