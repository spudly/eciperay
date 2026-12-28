# @eciperay/server

## 1.38.3

### Patch Changes

- Updated dependencies [7514789]
  - @eciperay/client@1.38.3
  - @eciperay/mcp-server@1.38.3
  - @eciperay/types@1.38.3

## 1.38.2

### Patch Changes

- Updated dependencies [2ec8fd2]
- Updated dependencies [747505b]
  - @eciperay/client@1.38.2
  - @eciperay/mcp-server@1.38.2
  - @eciperay/types@1.38.2

## 1.38.1

### Patch Changes

- Updated dependencies [8c320ee]
- Updated dependencies [236c1c3]
- Updated dependencies [a5fedff]
- Updated dependencies [3f1e6fa]
- Updated dependencies [10fffaa]
- Updated dependencies [e10112b]
- Updated dependencies [d7edae1]
- Updated dependencies [28095ad]
- Updated dependencies [0b5ec2f]
- Updated dependencies [6ce3a5a]
- Updated dependencies [c9d3447]
- Updated dependencies [1dd5dc4]
- Updated dependencies [02356d7]
- Updated dependencies [6b0eed3]
  - @eciperay/client@1.38.1
  - @eciperay/mcp-server@1.38.1
  - @eciperay/types@1.38.1

## 1.38.0

### Minor Changes

- 7f37967: URL imports now handle YouTube videos (#1403): a YouTube watch,
  youtu.be, Shorts, embed, or live URL takes a video path instead of the page
  scrape — the video's description and best caption track (manual captions
  preferred, auto-generated otherwise) are fetched via YouTube's internal player
  (innertube) API and fed into the same AI extraction the text importer runs,
  with provenance recorded as import_url with the video URL and the channel as
  author. Failures on this path are honest about what happened: a refused or
  bot-walled request says YouTube refused it, and a video with no caption track
  says it has no transcript — never the generic "no recipe on this page".

### Patch Changes

- 6ab49ad: Per-ingredient nutrition now has a final AI-estimate fallback
  (#1385): an ingredient still unresolved after source portions, serving/label
  matching, the DB reference-weight store, and garnish defaults receives a
  flagged AI estimate — per-100g values when the matched row lacks usable core
  values, a portion estimate for its gram weight, or a unit-specific weight
  estimate — persisted once on its `ingredient_nutrition` row (AI-estimate
  provenance / `portions_ai_estimate`) and reused by every later recipe instead
  of being re-estimated. Recipes whose lines all count (sourced or estimated)
  now reach the complete ('ready') status with the existing AI-estimate
  disclaimer wording; 'partial' remains only where estimation itself is
  impossible (a quantity-less line with no garnish default) or the AI tiers
  fail. Existing partial recipes are backfilled by this same pass on their next
  save/refresh — no separate migration. Per-ingredient rows now also resolve
  through the portions stored on the nutrition row, so estimated ingredients
  render their per-ingredient suffix the same as sourced ones.
- 7268625: AI fix-up passes now run the same nutrition-coverage resolution as
  import (#1386). A shared helper (`nutrition/fixupCoverage`) wraps the ONE
  coverage path — `refreshRecipeNutrition`, with its reference-weight store,
  serving/label matching, garnish defaults, and flagged AI-estimate fallback —
  and the passes that persist changed ingredients now invoke it: import
  ingredient linking after its proposal is persisted, the admin data-quality
  linking action for in-place link persistence, the admin reword action, and
  both AI tweak flows (single-shot and session) for the new versions they create
  (the admin linking new-version path already ran it through the shared save
  layer). Previously the reword and tweak version creators scheduled no
  nutrition refresh at all, so ingredients they created, renamed, or
  re-quantified kept stale or missing nutrition silently. Repaired ingredients
  added by the admin linking action now parse their proposed quantity text ("3
  cloves") into quantity/unit instead of landing quantity-less in notes, so they
  are countable. A fix-up that reduces coverage — a previously `ready` recipe
  recomputing to `partial`/`failed`, e.g. after a rename to a non-matching name
  — is surfaced as an explicit coverage-loss flag and warning log from the
  helper, and the stored nutrition carries the partial status and disclaimer
  rather than a confident partial total. Server-only change; no UI surface.
- Updated dependencies [f7189e6]
  - @eciperay/client@1.38.0
  - @eciperay/mcp-server@1.38.0
  - @eciperay/types@1.38.0

## 1.37.9

### Patch Changes

- 90a8f97: Serving-unit ingredients now count toward recipe nutrition (#1383):
  when an ingredient's unit is a labeled serving (scoop, packet, sachet, pouch,
  package, serving, container), nutrition resolves per serving from the matched
  branded/label entry's serving portion (Open Food Facts or USDA branded)
  instead of requiring a gram weight, and a generic backstop counts a
  protein-powder scoop from the database reference-weight store (migration 046
  seeds the standard whey label serving) when no specific product matches.
  Provenance flags stay accurate — AI-estimated serving portions still flag the
  total as AI-estimated, and OFF-sourced values still carry the Open Food Facts
  flag.
- 509195e: Quantity-less garnish ingredients now count toward recipe nutrition
  (#1384): at import, a garnish line with no quantity (zest, writing icing,
  sprinkles, a citrus slice, or any line noted as for garnish/decoration) is
  assigned a small standard default — zest 2 g, icing 5 g, sprinkles 2 g, a
  citrus slice 7 g, other garnishes 2 g — marked in its notes as an assumed
  quantity, and the same default applies when nutrition is recomputed for
  recipes imported earlier. The amounts are not hardcoded: they live in the
  database reference-weight store (migration 047, kind 'garnish', seeded from
  the values above), so correcting one is a data operation, never a code change.
  Substantive ingredients missing an amount, and "to taste" lines, stay
  quantity-less and uncounted rather than receiving an invented amount.
- a822fa8: Import routes now load the database reference-weight store and pass
  it into recipe preparation (#1384), so a quantity-less garnish ingredient
  actually receives its marked standard default quantity at import — previously
  the store was only loaded by the post-save nutrition refresh, so the line was
  saved quantity-less with no assumed-quantity note. The load is lazy (only when
  a quantity-less garnish-class line is present) and failure-tolerant: if the
  store cannot be read, the import still completes and the nutrition refresh
  counts the line later.
- 9f94cbe: Migration 046 now applies cleanly on databases where migration 047
  already ran (#1399): its kind check on the reference-weight store lists the
  full kind set including 'garnish', matching migration 047, so the two
  migrations compose in either apply order instead of failing on existing
  'garnish' rows.
- Updated dependencies [f29d966]
  - @eciperay/client@1.37.9
  - @eciperay/mcp-server@1.37.9
  - @eciperay/types@1.37.9

## 1.37.8

### Patch Changes

- 302a5fe: Server PostHog events now carry the deployment's identity (#1130):
  every event — including autocaptured exceptions from the Express error handler
  — is stamped with `fly_app_name` (the Fly app serving the request: production,
  the persistent preview, a per-PR review app, or a staging slot) and
  `github_sha` (the build baked into the image). All Fly environments share one
  PostHog project and server events previously recorded no host, app, or build,
  so the Dec 2026 `column r.status does not exist` hits from a stale pre-#641
  deployment could not be attributed; the next hit from any stale deployment now
  names its app and build exactly.
- 78387b5: Count-item reference weights move out of code into the database
  (#1382): the new `count_item_reference_weights` table, seeded from the former
  hardcoded tables plus blueberries (~1.5 g), sandwich cookies (~11 g), and a
  lemon slice (~7 g), is consulted after source and matched-food portions, so
  those lines in the Frosted Blueberry Loaf now count toward nutrition and
  adding a reference weight is a data operation, never a code change.
- 1fa2536: The auth path's read-first user lookup now survives transient
  Postgres pooler saturation (#736 recurrence): `upsertUserRecord`'s leading
  select — the frame in the 2026-12-23 recurrence stack — was the one pool touch
  on the auth path without the saturation guard, so a saturated session-mode
  pooler rejected it with `EMAXCONNSESSION` and failed the request outright. The
  lookup now goes through the same bounded backoff retry as the upsert fallback:
  saturation errors retry briefly, non-saturation errors propagate immediately,
  and the original error still propagates once the retries are exhausted.
- 0ec5db7: Carry `GITHUB_SHA` into the Docker runner stage so the runtime
  process can stamp `github_sha` on server PostHog events (#1394). The build-arg
  was previously declared only in the build stage, and Docker stages do not
  inherit ENV, so the #1130 deployment attribution never fired in deployed apps.
  A new guard test fails if the runner stage loses the ARG/ENV.
- @eciperay/client@1.37.8
  - @eciperay/mcp-server@1.37.8
  - @eciperay/types@1.37.8

## 1.37.7

### Patch Changes

- 324d084: URL imports now classify bot-challenge interstitials as a blocked
  fetch (#1352): when a site answers the import fetch with a challenge page
  instead of a refusal status (SiteGround's sgcaptcha "Robot Challenge"
  meta-refresh, Cloudflare's "Just a moment" / challenge-platform pages, captcha
  interstitial hosts, or a small challenge script/redirect stub), the import
  fails with the existing fetch-failure copy ("We couldn't fetch that page — the
  site may be blocking imports. Try pasting the recipe text instead.") instead
  of the no-recipe-found message, and the response carries the machine-readable
  `blocked_by_site` code. The client analytics vocabulary gains
  `blocked_by_site` as a `recipe_import_failed` failure_kind (#1341), classified
  from that code, so blocked imports are distinguishable from genuinely
  recipe-less pages in PostHog.
- 9fd9ada: Whole-fruit and whole-vegetable count ingredients now count toward
  recipe nutrition (#1354): lines like "1 whole Navel orange" or "½ orange" that
  carry no weight or volume unit resolve through a staple backstop of USDA
  reference portions (a medium navel orange at 140 g, plus apple, banana, lemon,
  lime, avocado, onion, and other common whole items, with size qualifiers
  selecting the matching reference portion) when the matched source entry's
  portion data misses. A whole item with no backstop entry still returns no
  grams and surfaces as partial rather than inventing a weight.
- Updated dependencies [324d084]
- Updated dependencies [2eb1265]
  - @eciperay/client@1.37.7
  - @eciperay/mcp-server@1.37.7
  - @eciperay/types@1.37.7

## 1.37.6

### Patch Changes

- b1d7bfe: Load the SSR renderer bundle through `vm.SourceTextModule` instead of
  a dynamic import. The production server runs under tsx, whose module loader
  re-transforms the pre-bundled 6 MB renderer file on import and inflated the
  first document render's footprint by ~500 MB RSS; evaluating the bundle
  directly in V8 keeps the first-render growth to the web graph's own cost. The
  production start script now passes `--experimental-vm-modules` so the VM
  loader is available (with a native-import fallback where it is not).
- @eciperay/client@1.37.6
  - @eciperay/mcp-server@1.37.6
  - @eciperay/types@1.37.6

## 1.37.5

### Patch Changes

- 8a10a0f: Define `process.env.NODE_ENV` as `"production"` when building the SSR
  bundle (#1266): the bundle previously left every NODE_ENV check in the
  web/design-system graph as a runtime lookup, so the development branches of
  React and other libraries shipped and loaded alongside the production ones —
  the first SSR document render grew the server process by ~550MB RSS. With the
  value baked in at bundle time, esbuild drops the dev branches from the bundle
  entirely.
- 8a1fe0a: Round recipe nutrition values to nutrition-label precision at the
  source (#1271): calories to a whole number, macros to at most one decimal,
  sodium to whole mg, and prepared weight to whole grams. The rounding is
  applied where refreshRecipeNutrition stores its per-serving totals and in the
  row-mapping layer that serves stored rows, so the API, web, and app all show
  the same label-style values (e.g. 0.000625 g fat now presents as 0) instead of
  raw float sums; meal and meal-plan aggregate totals are rounded on output as
  well.
- fa106ad: Recipe detail now shows each ingredient's per-serving calories and
  net carbs (#1275), computed server-side from the same per-ingredient nutrition
  values as the recipe totals. Ingredients that could not be counted are visibly
  marked "not counted in nutrition totals" instead of silently showing nothing,
  and net carbs read as unknown when an ingredient's fiber is unknown.
- 26ff4c0: Fix nutrition totals silently excluding unmatched ingredients
  (#1276): a refresh that skips any ingredient now stores status 'partial' with
  a disclaimer stating the totals are partial instead of presenting them as
  complete ('ready'), a standard large egg (50 g) counts for count-unit egg
  lines so an egg can no longer drop out of the totals, meal/plan aggregation
  contributes partial portions while inheriting the 'partial' status, and recipe
  cards label partial satiety as 'Satiety partial'.
- 2c9473d: Resolve count-unit gram weights from the matched source entry's own
  portion data (#1279): USDA foodPortions and branded serving sizes and Open
  Food Facts serving sizes are captured at match time and stored on the
  ingredient nutrition cache row, the gram conversion consults those portions
  for count units (slices, cloves) before giving up, and when a matched entry
  carries no usable portions a one-time AI portion estimate is stored, flagged
  so totals built from it are marked as AI-estimated. Count lines that still
  cannot resolve keep the #1276 partial behavior.
- bc77349: Serve resized recipe-image variants as WebP instead of preserving the
  source format (#1334): the resize pipeline kept AI-generated PNG photos as
  PNG, so the recipe page's w=1200 hero variant weighed 2,360 KiB (~72% of page
  bytes and the LCP element). Variants are now re-encoded to WebP at quality 80
  — the same hero pixels measure ~110 KiB — and the cached-variant key carries
  the `.webp` format suffix so pre-fix variants cached in storage under the old
  key are never served again (they remain matched by variant deletion's `__w`
  prefix listing).
- Updated dependencies [5bad73f]
- Updated dependencies [fa106ad]
- Updated dependencies [26ff4c0]
- Updated dependencies [70c9323]
- Updated dependencies [61d2dbf]
- Updated dependencies [302fd49]
- Updated dependencies [7273333]
- Updated dependencies [5f9da71]
  - @eciperay/client@1.37.5
  - @eciperay/types@1.37.5
  - @eciperay/mcp-server@1.37.5

## 1.37.4

### Patch Changes

- 8aa4308: Add the #1051 data-quality matching-confirmation flow and the UI
  flagging / Open Food Facts attribution surfaces. Below-threshold USDA / Open
  Food Facts candidates the lookup proposes for an ingredient are now persisted
  (migration 041) instead of discarded, and the admin Data Quality page gains a
  "Nutrition matches to confirm" section — inside the existing DQ queue, not a
  parallel flow — where each unconfirmed AI estimate can be confirmed onto a
  proposed source entry (the stored values upgrade in place to that entry's
  real-source values, healing every recipe and meal that uses the ingredient) or
  kept as an estimate (the settled row is not re-proposed). New admin endpoints
  `POST /admin/data-quality/nutrition-matches/:nutritionId/confirm` and
  `/reject` back the section, and the DQ payload carries the pending matches.
  For flagging/attribution: the recipe nutrition disclaimer now explicitly flags
  AI-estimated values as estimates (never measured data) and carries the Open
  Food Facts ODbL attribution when OFF values contributed; meal and meal-plan
  totals now receive the stored per-recipe / per-ingredient provenance flags
  through the meal/plan loaders (previously dropped) and the shared summary line
  appends "includes AI-estimated values" and/or "includes Open Food Facts data
  (ODbL)" wherever it renders. No bulk backfill: existing recipes and meals keep
  their stored values and disclaimers until their next edit or refresh.
- 5a60de2: Add the component/sub-recipe model (#1063 tranche 1 of 3): an
  ingredient row can now be a third kind, 'recipe', referencing another recipe
  through `componentRecipeId` (migration 042 — no new table; the reference rides
  the existing ingredients storage and versioning, and deleting a component sets
  it null so parents degrade gracefully). The row's quantity is its reference
  servings — how many servings of the component the parent uses — with unit null
  and name a save-time snapshot of the component's title. One shared expansion
  function, `expandRecipeIngredients` in @eciperay/client's componentExpansion
  (re-exported for the server), resolves recipe rows into the component's
  ingredients scaled exactly once via componentScale = parentScale ×
  (referenceServings ÷ componentServings) — nested components recurse with a
  depth cap of 5, and a deleted, inaccessible, or cyclic component expands to a
  graceful placeholder instead of an error. Server save paths validate that each
  component is readable by the recipe's owner (own + public recipes), reject
  references that would create a cycle (direct or transitive, depth-capped walk)
  and recipe rows that name no component, and normalize recipe rows (snapshot
  name, null unit) on save. Display/editor, shopping-list, nutrition, and
  cook-mode integration follow in tranches 2 and 3.

  Tranche 2 (display, editor model, shopping, nutrition): a component row now
  renders on the recipe detail view-model as its servings-anchored line ("2
  servings Yogurt Ranch Dressing") with the component's href carried alongside,
  and as plain text in print and schema.org output; a deleted component renders
  "(recipe unavailable)" from its snapshot name. The recipe form model gains the
  component-reference row builder and picker candidate filtering. Shopping lists
  expand component references into the component's actual ingredients — scaled
  exactly once through the same expansion function, grouped with the parent's
  own ingredients, with the component title carried as source provenance.
  Nutrition counts the component's expanded ingredients instead of skipping the
  reference, and editing a component marks its referencing parents' nutrition
  pending. The recipe detail response carries "Used in" (the readable parents
  referencing a component), and deleting a referenced recipe warns with the
  parent count in the confirmation. Cook-mode integration follows in tranche 3.

- 3ce2802: Run recipe warnings during import and repair before save (#1068):
  URL, text, image, and bulk imports now compute recipe warnings on the
  extracted recipe before it is saved — generating ingredient references in the
  shared import path so the full warning set applies — expand collective
  mentions ("add the spices") to the named ingredients via the AI linking pass's
  rewording where it can, and include the warnings that remain in the import
  response so the importer sees them at import time instead of discovering them
  on a later view. Bulk import results carry each created recipe's warnings, and
  the client import API types expose them (`ImportResult.warnings`).
- 4caf881: Repair missing ingredients and missing steps in the same AI pass
  (#1083): deterministic `missing-step` detection joins the recipe warnings (a
  preparation-class ingredient no step references, or a step referencing a
  preparation no step performs, carrying the implicated ingredient/step IDs);
  the consolidated linking pass now runs repair FIRST — reparse the source URL
  for imports (recovered source data wins), then AI completion in the same pass
  (missing ingredient with a sensible quantity, or the missing preparation step,
  flagged AI-added and validated) — and linking/collective/rewording run on the
  completed data (order: repair → link/collective → reword). When repair fails
  on a missing ingredient, linking stays disabled (#1075) and the pass reports
  the failure. Editor and Admin Data Quality surfaces apply repairs as
  author/admin-accepted proposals, never silently.
- ee78876: Fall back to page body text when a URL import finds no structured
  recipe data (#1222): pages that publish the recipe as ordinary post text only
  — no Recipe JSON-LD and no usable recipe text in the meta description — now
  extract the main article content from the fetched page (boilerplate,
  navigation, headers/footers, and script/style payloads stripped, capped at the
  text-import plain-text maximum) and run it through the same Claude parsing
  pipeline the text-import route uses, instead of returning 422. Successful
  fallback imports record the same `import_url` provenance with the source URL
  as a structured-data import; pages whose body yields no recipe text keep the
  existing 422 and message, and the structured-data path is unchanged.
- 7161580: Fix production nutrition computation failing for every new and edited
  recipe (#1235). `ingredients.quantity` is a Postgres `numeric` column, which
  node-pg returns as a string; `fetchVersionIngredients` cast it to `number`
  without coercing, so `unitToGrams`' `Number.isFinite` guard rejected every
  ingredient's quantity, the per-ingredient sum had zero contributing
  ingredients, and the refresh marked the recipe `nutritionStatus: failed`.
  `fetchVersionIngredients` now coerces the quantity to a real number
  (non-numeric values become null, i.e. non-contributing) at the database
  boundary where the declared row type becomes true.
- acda6a3: Full-app SSR (#984, tranche T1): the web provider stack moves out of
  the client entry into a shared `AppProviders` tree that takes its
  environment-specific instances as props (usable server-side), and the route
  definitions become a single `routes` tree. The router module exports the
  environment-appropriate router — a browser router in the browser, React
  Router's static handler on the server — and the Express server renders every
  page through that static handler (`packages/web/src/ssrEntry.tsx`, bundled as
  the one `renderApp.mjs` SSR bundle): there is no per-route SSR table and no
  page is excluded from server rendering. The render is a complete HTML document
  produced by the React tree — per-page title, meta, canonical, and JSON-LD
  included — streamed straight to the response; the client entry hydrates it
  with the session and query cache the server rendered with, both carried in the
  document. The recipe route's loader supplies the server render's data, answers
  the canonical-slug redirect itself (the bare-ID form included), and gives
  missing or private recipes their real 404/403 status. There is now ONE recipe
  route: the canonical `/recipe/:id/:slug?` permalink renders the unified recipe
  page, and `/recipes/:recipeId/:slug?` only redirects to it. No visible change
  beyond that redirect.
- cb9d720: Retire the SPA document fallback (#984, tranche R5 — the final SSR
  tranche): `staticWeb` now serves static assets only, so the built `index.html`
  is never served as a page again and the consent page's `noindex` string
  substitution it carried is gone (the SSR document already renders that head
  via `StaticPageHead`). The SSR gate is renamed from `SSR_PUBLIC_RECIPE` to
  `SSR_ENABLED` in the server and all three Fly configs, since SSR now covers
  every route. A renderer bundle that fails to load, or a built document whose
  assets are unavailable, is now a loud non-cacheable 500 instead of a silent
  fall-through to the SPA shell (Stephen's Q3 Option A). Cache/perf pass
  (original T8): anonymous SSR HTML keeps the `public, max-age=60` policy with
  credentialed responses `private, no-store`, SSR documents keep streaming via
  `onShellReady`, and hashed bundle assets under `assets/` are now served with a
  one-year immutable cache while other dist files keep the default cache.
- Updated dependencies [534d444]
- Updated dependencies [dd13139]
- Updated dependencies [5320f52]
- Updated dependencies [a981649]
- Updated dependencies [a91532f]
- Updated dependencies [4f7e4cd]
- Updated dependencies [ba94820]
- Updated dependencies [6821aed]
- Updated dependencies [76db681]
- Updated dependencies [56c767a]
- Updated dependencies [ce64282]
- Updated dependencies [ce64282]
- Updated dependencies [fcd0cba]
- Updated dependencies [ce64282]
- Updated dependencies [ce64282]
- Updated dependencies [8aa4308]
- Updated dependencies [663b0ae]
- Updated dependencies [5a60de2]
- Updated dependencies [3ce2802]
- Updated dependencies [4caf881]
- Updated dependencies [d27f731]
- Updated dependencies [acda6a3]
- Updated dependencies [85dafee]
  - @eciperay/client@1.37.4
  - @eciperay/types@1.37.4
  - @eciperay/mcp-server@1.37.4

## 1.37.2

### Patch Changes

- a01931c: Rewire nutrition calculation onto the per-ingredient cache (#1051,
  calc tranche). Recipe nutrition is now a deterministic sum of per-ingredient
  cached values — each ingredient resolved through the USDA → Open Food Facts →
  AI-estimate chain (stored AI estimates are re-checked against the real sources
  on every refresh, per the self-upgrade rule), converted from its quantity to
  grams, and scaled by its per-100g values — replacing the whole-recipe AI
  estimate, which is removed. Direct meal ingredients resolve through the same
  chain, and meal/plan aggregate totals propagate the provenance flags
  (`containsAiEstimate` / `containsOffValues` on `NutritionInfo` and
  `AggregatedNutrition`; `nutrition_has_ai_estimate` / `nutrition_has_off` and
  the `nutrition_id` link are now written on refresh and meal save). Ingredients
  whose quantity cannot be converted to grams (count units such as cloves) do
  not contribute, rather than receiving an invented weight; a recipe or meal
  entry with no contributing ingredient stores failed nutrition instead of
  fabricated numbers. No backfill: existing recipes and meals keep their stored
  values until their next edit or refresh. The Data Quality
  matching-confirmation flow and the UI flagging/attribution surfaces remain
  later tranches of #1051.
- 5a95b53: Add the per-ingredient nutrition cache storage (#1051, tranche 1).
  Migration 039 creates the shared `ingredient_nutrition` table — one row per
  normalized ingredient name, reused across recipes and meals — with per-100g
  values (fiber and sugar nullable, since Open Food Facts sometimes lacks them),
  full provenance on every value (`usda_fdc` / `open_food_facts` /
  `ai-estimate`, plus the FDC id or OFF code, USDA dataset, and brand), and
  match bookkeeping for the Data Quality confirmation flow. `ingredients` and
  `meal_ingredients` gain a nullable `nutrition_id` link, and `recipe_versions`
  / `meal_ingredients` gain denormalized `nutrition_has_ai_estimate` /
  `nutrition_has_off` flags whose defaults describe legacy rows accurately. No
  backfill: existing values are untouched until their next refresh. The
  USDA/OFF/AI lookup chain that fills the cache lands in later tranches.
- 09c81a3: Admin user deletion (#1052, tranche 1): new admin-only
  `DELETE /admin/users/:userId` endpoint behind `requireAuth` + `requireAdmin`.
  The endpoint loads the target, refuses self-deletion and deletion of another
  admin (the admin role must be removed first) with 400, and inventories the
  target's owned data (recipes, meals, meal plans, share grants given/received,
  family grants given/received). An account that is not flagged
  `is_internal_test` and owns content is flagged as holding real content:
  without `{confirmRealContent: true}` in the request body it returns 409 with
  the full inventory and deletes nothing; with confirmation (or for
  QA-flagged/empty accounts) it deletes the `users` row — cascading all owned
  data — then removes the Supabase auth identity via
  `deleteAuthUser(target supabase_uid)`, returning 502 if the auth delete fails,
  and emits a `serverLog` audit event on success (warn on the 409 path).
  `@eciperay/types` adds `AdminUserOwnedData` and `AdminUserDeleteResult`;
  `@eciperay/client` adds `deleteUser(userId, {confirmRealContent?})` to
  `createAdminUsersApi`. Host wiring of the design-system delete UI is a later
  tranche, gated on the @spudly/ui release containing design-system#1177.
- dd2c758: Fix intermittent "AI service error" (502) failures when running
  ingredient linking (#1077). The AI linking pass now requests up to 8192 output
  tokens instead of 2048, so long recipes no longer truncate mid-JSON, and a
  `max_tokens` stop is treated as the truncation it is. When the AI layer still
  fails — an upstream Anthropic error after retries, a connection failure, or an
  unparseable/truncated response — the endpoint now returns the deterministic
  text-matching proposal instead of a bare 502: the proposal is flagged
  `source: "matcher-only"` and carries a visible notice. The admin data-quality
  Run linking action persists a fallback proposal with outcome
  `linked-matcher-only` and surfaces the notice on the page, and the recipe
  editor applies a fallback proposal while showing its notice. Genuine non-AI
  errors still propagate as errors.
- 8316ef1: Link ingredients automatically on create, import, and edit (#1078).
  The deterministic ingredient matcher now runs on every recipe write through
  the shared save layer — manual create, edit/version save (including
  version-content edits) — unioned with any references the caller already sent,
  so recipes no longer arrive unlinked unless the author hand-assigns links or
  clicks "Run linking". Imports (URL, text, image, bulk) additionally get one
  automatic AI linking pass after the save commits: it persists the AI-completed
  proposal (falling back to the matcher-only proposal when the AI layer fails,
  per #1077) and never fails the import. In the editor, AI linking remains the
  manual "Run linking" enhancement on top of the always-present matcher links.
- 667e8d5: Let the admin data-quality Run linking action run on partially-linked
  recipes (#1079). Previously any stored link made the action return
  `skipped-already-linked`, so a collective mention on a partially-linked recipe
  could not be fixed from the data-quality page. The linking proposal is now
  union-merged with the version's stored links — an existing stored link is
  never dropped — and a pass over an already-linked recipe reports outcome
  `expanded-links` instead of a silent skip.
- 55756dd: Show resolved collective references on the linking display surfaces
  (#1081, tranche 2b). When an AI linking suggestion resolves a collective
  reference ("the vegetables"), the recipe editor (web and app) now lists each
  resolution — term, step, and the ingredients it expanded to — below the form,
  computed by the new shared `resolvedCollectiveDisplays` helper in
  `@eciperay/client`. The admin data-quality Run linking action returns its
  resolutions expanded for display (`resolvedCollectives` on the action result,
  with step numbers and ingredient names), and the data-quality page shows them
  after a run, replacing the list on every run so a run that resolved none
  clears the previous one.
- 6cb8493: Report resolved collective references from the AI ingredient-linking
  pass (#1081, tranche 2). The linking prompt now asks the model to report each
  collective reference it expands ("the vegetables" → its member ingredients),
  the response schema carries the new `resolvedCollectives` field, and the
  merged proposal validates every reported resolution against the merged links —
  unknown steps or ingredients, empty terms, duplicates, and expansions with
  fewer than two linked members are dropped. Matcher-only fallback proposals
  report no resolutions. `@eciperay/client`'s `IngredientLinkProposal` gains the
  optional `resolvedCollectives` field (with the new `ResolvedCollectiveLink`
  type) so editor and data-quality surfaces can show what was resolved in a
  later tranche.
- 6bf4ff2: Collective-mention rewording (#1081 final tranche): the AI linking
  pass now also proposes each resolved collective's step text rewritten to name
  the ingredients explicitly (`rewordedSteps`, validated server-side against the
  resolved collectives; `original`-provenance recipes never receive rewordings,
  and matcher-only fallbacks return none). Reworded state is persisted as
  `recipes.instructions_reworded_at` (migration 040), exposed on the recipe
  detail type, stamped when a rewording is accepted/applied (including the
  import path's reworded flag) and cleared on hand edits of
  instructions/ingredients. The editor shows the proposed text alongside each
  resolved collective and applying the proposal applies it to the form (never
  silently); the Data Quality admin action applies rewordings directly as a NEW
  recipe version so the change can be reverted.
- e55671e: Fix the By-ingredient browse picker 500ing in production (#1090):
  LIST_INGREDIENT_NAMES_SQL paired SELECT DISTINCT with ORDER BY lower(name),
  which Postgres rejects (42P10). The query now dedupes with GROUP BY, keeping
  the same case-insensitive alphabetical picker results.
- 12d9db4: Unlock recipe content in the plain Edit flow (#1106): EditRecipePage
  and EditRecipeScreen no longer pass `contentLocked` to the recipe form, and
  the `contentLocked` plumbing is removed from RecipeFormHost and RecipeForm, so
  ingredients, instructions, and tips edit like any other field and the "locked
  on the active version / create a draft" banner never renders there. On the
  server, `PUT /recipes/:id` no longer returns 409 for a content change on the
  active version — a content change (ingredients, instructions, or tips) on a
  non-editable version now versions transparently: the submitted content is
  written to a new version derived from the active one and becomes current in
  the same transaction, leaving the old version restorable from history.
  Metadata-only saves and editable-version saves keep writing in place.
- ff99257: Resolve users read-first on the auth path (#736 / #982 recurrence):
  `upsertUserRecord` now looks the user up by `supabase_uid` first and returns
  the stored row without writing when the email and display name already match,
  running the insert/update only for a first login or an actual change —
  previously every authenticated request led with a row-rewriting upsert, and
  the pool-saturation fallback only engaged after that write had already failed
  against the saturated session-mode pooler, so a burst (the 2026-12-10 admin
  link-ingredients run) kept the 15-client pool exhausted past the fallback's
  retry window. The saturation fallback (with its bounded retries) still guards
  the remaining writes, and first-login creation is unchanged. The
  personal-access-token path gets the same treatment: `last_used_at` is now
  touched at most once per hour per token, with a plain existence select
  distinguishing a recently-touched live token from an unknown or revoked one,
  so revocation is still checked on every request without a write per request.
- 347974e: Rewire the server SSR shell off @spudly/ui's AppShellPage onto the
  host copy in @eciperay/client (#995, DS #1137 program): renderPublicRecipe,
  renderRecipes, and buildAppShellProps now take the shell page and its props
  type from @eciperay/client (new ./AppShellPage subpath export), clearing the
  last eciperay consumer blocking design-system#1162's deletion of the DS
  original. The server still pins @spudly/ui ^11 for its remaining DS pages
  (PublicRecipePage, RecipesPage); the shell's props data is unchanged, so the
  SSR HTML's content is unchanged. Fix round: the server typechecks the shell
  through a local type boundary
  (packages/server/src/types/eciperayClientAppShellPage.d.ts, mapped only in
  tsconfig.typecheck.json) because the client module's @spudly/ui v17 type graph
  pulls react-native's global fetch declarations into the server's Node/undici
  program; runtime resolution (Jest, the SSR bundle) still uses the real client
  source.
- 829eb21: Text imports can record a source URL (#1056): `ImportTextSchema`
  accepts an optional `sourceUrl` (validated as a URL, like the URL-import
  path), `importFromText` threads it through the parse and
  `prepareImportedRecipeInput` so the saved recipe carries `sourceUrl`, and a
  text import with a source URL records provenance exactly as a URL import does
  (`import_url` with the URL as detail) while bare text imports keep
  `import_text`. `@eciperay/client`'s `importText` accepts a `sourceUrl` option
  and the web and app paste-text forms collect an optional Source URL and pass
  it through.
- Updated dependencies [74598ce]
- Updated dependencies [f5d5c09]
- Updated dependencies [45e134d]
- Updated dependencies [eae7ba3]
- Updated dependencies [a01931c]
- Updated dependencies [09c81a3]
- Updated dependencies [dd2c758]
- Updated dependencies [a1a1ec8]
- Updated dependencies [55756dd]
- Updated dependencies [6cb8493]
- Updated dependencies [6bf4ff2]
- Updated dependencies [dab7405]
- Updated dependencies [357b853]
- Updated dependencies [d703947]
- Updated dependencies [38686a5]
- Updated dependencies [91a0322]
- Updated dependencies [347974e]
- Updated dependencies [829eb21]
  - @eciperay/client@1.37.2
  - @eciperay/types@1.37.2
  - @eciperay/mcp-server@1.37.2

## 1.37.0

### Minor Changes

- 5bb861e: Imports are now reworded at import time (#970): URL, image/OCR, and
  paste-text imports all run the existing #831 reword transformation
  (description + instruction prose rewritten in fresh wording; title, servings,
  times, ingredients, and step order/actions/temperatures/durations preserved)
  server-side before the recipe is saved, so the stored recipe is the reworded
  one from birth. Public-by-default (#609) applies only when the reword
  succeeds; if the reword step fails or is unavailable, the import still
  completes but lands private and is flagged for the Admin Data Quality queue
  (`needs-reword`, via the failure recorded as the first version's change
  summary — the same representation the admin reword action uses), where the
  manual reword action remains. A recipe reworded at import is not offered a
  redundant reword in the queue.

### Patch Changes

- f4201f0: Fix URL import creating empty "Unknown Recipe" shells (#1058): when
  extraction produces no ingredients and no instructions,
  `POST /api/recipes/import/url` now fails with HTTP 422 ("Sorry, we weren't
  able to find the recipe on that page.") and creates no recipe, instead of
  saving a placeholder recipe whose description was a rewriter refusal sentence.
  AI refusal output ("I cannot rewrite this…") is never persisted as a title or
  description — the description-rewrite, description-generation, parse, and
  reword passes all treat a refusal as no output, and a reword that drops all
  recipe content counts as a reword failure. Duplicate detection never matches a
  recipe with no ingredients and no instructions, so a pre-existing empty shell
  can no longer block a legitimate import with a 409. Regression tests cover the
  422/no-create import and the duplicate-of-empty import.
- 69347e8: Retry the pool-saturation fallback lookup in `upsertUserRecord` with
  bounded backoff (#736 recurrence): the fallback select goes through the same
  saturated session-mode pool as the upsert it rescues, so a single unguarded
  select threw the same `EMAXCONNSESSION` / connection-timeout error uncaught
  and the request failed as if no fallback existed. The select now retries up to
  three times (100 ms, 300 ms, 900 ms) when it hits pool saturation itself; if
  every attempt is saturated, or a retried select finds no row (genuine first
  login), the original upsert error propagates, and a non-saturation select
  error propagates immediately unretried.
- 9af6046: Wire up discovery save / hard hide on web and native (#794, tranche
  2): when no search or filter is active, signed-in discovery on both hosts runs
  on the authenticated ranked feed (`GET /discovery/feed`, which now also
  returns each item's `authorId`); with a search active it keeps the public
  #611/#612 search. Signed-in discovery cards gain four actions — Save/Unsave
  (state-aware), Not interested (hard hide), Show less like this, and
  Follow/Unfollow — through a shared client hook (`useDiscoveryCardActions`)
  that fires the tranche-1 discovery calls and invalidates the feed + saved
  queries. Saved recipes merge into the own list with a "Saved" badge (Stephen's
  decision 4b — no distinct Saved section). Signed-out browse is unchanged and
  offers no actions. The Profile "Hidden recipes" list is gated on
  spudly/design-system#1108 (a `hiddenRecipes` data prop for the DS ProfilePage,
  which the pages-only DS does not yet expose).
- 91bc620: Own-library browse modes foundation (#794, tranche 3): the recipe
  list gains a real server-side `title` sort (`sort=title&sortDir=asc` orders by
  case-insensitive title across pages, on the own, shared-with-me, and public
  lists) so the A–Z view groups the whole library instead of one client-fetched
  page, and a new `GET /recipes/ingredient-names` endpoint returns the distinct
  ingredient names across the requester's own + shared + saved recipes (saved
  recipes contribute only while public, per the tranche-1 visibility guard) for
  the By-ingredient picker. The client gains `recipes.listIngredientNames`, a
  user-scoped `queryKeys.ingredientNames`, and the tested browse-mode grouping
  layer (`groupRecipesByTag` for Categories, `groupRecipesByFirstLetter` for
  A–Z, `RecipeBrowseMode` + `parseRecipeBrowseMode` for #468-style
  location-state persistence). Rendering the modes in the hosts is gated on
  spudly/design-system#1140 (RecipesPage grouped own sections + browse-mode
  switcher contract, filed with this tranche — the DS is pages-only, so hosts
  cannot compose grouped sections themselves); the hosts adopt it via a version
  bump when it lands.
- 770fd68: Add privacy-safe request context to the `missing_token`
  auth-rejection telemetry (#951): the log line now carries the route (path
  template, or the query-stripped path), method, truncated user-agent, origin,
  the Authorization header shape (`absent` / `non_bearer` / `bearer_empty` /
  `bearer_present`, via the new `authHeaderShape` helper), and whether a session
  cookie was present (cookie name matched only, via the new `hasSessionCookie`
  helper). No token or cookie value is ever logged, and the Supabase-error
  rejection branches are unchanged.
- 522e8a6: Admin Data Quality page loads in constant time regardless of recipe
  count (#957): GET /admin/data-quality no longer loads every recipe's full
  detail one at a time, serially. The candidate query now computes the cheap
  column-level flags (image, provenance, ingredient/instruction existence) in
  SQL so provably clean recipes never get a detail load, and all remaining
  candidates' details are loaded in a single batched `id = any($1)` query and
  grouped in memory — the returned queue is identical, computed by the same
  shared recipeWarnings module.
- 850cd0f: Meals page loads in constant time regardless of meal, member, and
  plan-entry counts (#958): `listMealsForUser` no longer calls `loadMealDetail`
  once per meal in a serial loop, `loadMealDetail` no longer loads member
  recipes one at a time (loadAccessibleRecipe, then
  loadRecipeRowIgnoringAccess + userHasShareAccess per member), and
  `loadMealPlanDetail` no longer loads each plan entry serially. All three paths
  now use the #644 batching pattern — a constant number of `any($1)` queries
  (meals, meal members, meal ingredients, recipes, share access), grouped in
  memory and assembled with the same toMember / toIngredientMember mappings and
  nutrition aggregation helpers — so returned payloads are unchanged.
  Query-counting tests cover the meals list, the meal detail, and the meal-plan
  detail paths.
- 522c51a: SSR pages now serve the page's real head in the initial HTML (#961):
  when an SSR route streams the built SPA document template, it substitutes the
  page's shared #414 head config into the template head before streaming. A
  public recipe page serves its title, meta description, canonical link, Open
  Graph and Twitter cards (from `buildPublicRecipeHead`), and its Recipe JSON-LD
  (from `buildRecipeJsonLd`, now also re-exported from
  `@eciperay/client/pageHead`) in the head; the `/recipes` discover page serves
  its Discover title/description/canonical from `buildStaticPageHead` for
  `/recipes`. Client `PageHead` behavior is unchanged — it re-applies the
  identical values after hydration.
- 5d57409: Meal cook mode now shows ingredients (#963): the meal cook plan
  carries a per-step scaled-ingredients panel on each timeline step — the step's
  linked ingredients, scaled to the servings the meal cooks that member recipe
  at, composed server-side by `buildMealCookPlan` exactly as recipe cook mode
  computes them (#643), including the mise en place gathering of unreferenced
  ingredients on a linked recipe's first step and an explicit no-panel marker
  for linked steps that use no ingredients. `MealTimelineStep` gains the
  optional `ingredients` field in the DS `CookingModePageIngredients` shape
  (`heading` + `lines`), and both hosts (web `MealCookingModePage`, app
  `MealCookingModeScreen`) pass each step's panel through to
  `MealCookingModePage` unchanged, so meal steps render their panel just like
  recipe steps.
- d84a8a1: Force recipes owned by internal/test accounts to stay private (#969):
  a new `users.is_internal_test` flag (migration 037, set by manual update like
  `is_admin` — never a hardcoded email) marks accounts such as the shared QA
  account. The recipe create path — manual create, URL/text/image/bulk import,
  AI create sessions, and MCP `create_recipe`, which all funnel through the
  shared save layer — forces `visibility = 'private'` for flagged owners in the
  provenance/visibility write, overriding both the #609 public-by-default
  resolution and any explicit visibility. The sharing endpoint (also the MCP
  `update_recipe` visibility path) refuses public/unlisted for flagged owners
  with a 403, and the admin Data Quality make-public action refuses them too
  (and is no longer offered for their recipes in the queue). Clones already
  insert as private and stay that way. Migration 037 also sweeps
  already-published flagged-owner recipes back to private with share tokens and
  grants revoked, and a new `forceInternalTestRecipesPrivate` server script
  repeats that sweep (reporting each recipe) for accounts flagged after the
  migration runs. `/auth/me` and the shared `User` type now carry
  `isInternalTest`.
- c6fc1f9: Admin user management (#978): new admin-only server endpoints under
  `packages/server/src/routes/admin/` — `GET /admin/users` lists users (email,
  display name, `is_admin`, `is_internal_test`) with search by email/display
  name and pagination, and `POST /admin/users/:userId/admin` /
  `POST /admin/users/:userId/internal-test` set or unset exactly one role flag
  each. The server refuses an admin removing their own admin role (self-lockout,
  rejected before any update). The DS `AdminUsersPage` (design-system #1136,
  @spudly/ui 17.2.0) is hosted in @eciperay/client and wired on web at
  `/admin/users` (a Users entry in `buildAdminNav` alongside Tags and Data
  Quality, plus a Users card on the admin landing page) and in the app as an
  admin-only Profile-stack screen; both hosts supply the list from the new
  endpoint, mark the signed-in admin's own row so their Admin toggle renders
  disabled, and perform role changes through the endpoints with the page's
  spinner/toast pattern, patching the cached list on success only.
- aefd765: fix(server): serve the auth user upsert from the existing row when
  the local pg pool times out acquiring a connection (pooler saturation, #982),
  extending the #736 EMAXCONNSESSION fallback to the pg-pool connection-timeout
  phase
- b176814: Fix the admin Data Quality set-provenance failure (#983): migration
  038 extends the `recipes_provenance_source_check` database constraint to allow
  the explicit `unknown` provenance source. #831 added `unknown` to the
  `RecipeProvenanceSource` type, the provenance zod schema, and the admin editor
  — a set provenance record meaning the source genuinely isn't known, which
  satisfies the make-public provenance requirement — but migration 029's check
  constraint was never updated, so `adminSetProvenance` (and any other write of
  an `unknown` provenance) violated the constraint in production. The constraint
  now carries the full canonical source set, pinned by a migration test against
  the values migration 029 allowed plus `unknown`.
- Updated dependencies [5273d3d]
- Updated dependencies [d92da2b]
- Updated dependencies [cd39d01]
- Updated dependencies [178bdb6]
- Updated dependencies [7c58f68]
- Updated dependencies [c6b08f0]
- Updated dependencies [e4e3542]
- Updated dependencies [97e28d8]
- Updated dependencies [374cf48]
- Updated dependencies [22efb46]
- Updated dependencies [4ce9ed9]
- Updated dependencies [9af6046]
- Updated dependencies [91bc620]
- Updated dependencies [5ee1a6a]
- Updated dependencies [f7f9047]
- Updated dependencies [bf1abbc]
- Updated dependencies [522c51a]
- Updated dependencies [5d57409]
- Updated dependencies [d84a8a1]
- Updated dependencies [c6fc1f9]
- Updated dependencies [13e8d69]
- Updated dependencies [d2ff23e]
  - @eciperay/client@1.37.0
  - @eciperay/types@1.37.0
  - @eciperay/mcp-server@1.37.0

## 1.36.5

### Patch Changes

- @eciperay/client@1.36.5
  - @eciperay/mcp-server@1.36.5
  - @eciperay/types@1.36.5

## 1.36.4

### Patch Changes

- ff30272: Repair and complete the recipe-finding foundation (#794, tranche 1,
  no UI): the discovery feed SQL no longer filters on the dropped
  `recipes.status` column; the saved-recipes list returns full card data (slug,
  image, author, rating/satiety meta) and only surfaces a saved recipe while it
  is public, owned by the saver, or shared with the saver; `GET /public/recipes`
  resolves optional auth and excludes an authenticated viewer's hard-hidden
  recipes (anonymous behavior unchanged); and the client discovery API is
  complete — feed, save/unsave/listSaved, hide/unhide/listHidden, recordSignal,
  and listFollowing/follow/unfollow — with `discoveryFeed`, `savedRecipes`, and
  `hiddenRecipes` query keys.
- aa6c6c5: Serve Digital Asset Links (#823): `GET /.well-known/assetlinks.json`
  now returns the real association JSON (content-type application/json)
  declaring the Android app `com.eciperay` with the Play App Signing key's
  SHA-256 fingerprint, instead of the SPA fallback's index.html — so Android
  password managers can offer the saved eciperay.com credential inside the app.
  The route is registered with the other server-served top-level files
  (robots.txt, sitemap.xml) ahead of the web static/SPA fallback.
- f12e69e: Add production verification (#838): a post-deploy smoke suite runs
  after each production release (the Release workflow now calls prod-smoke.yml —
  a Playwright suite against www.eciperay.com covering the signed-in GET
  /recipes full-document contract from #793 and a search sanity query, plus an
  Android release-build sign-in + data-load Maestro smoke for the #822 failure
  class), with failures filing/commenting a prod-smoke bug instead of passing
  silently. Handled failures are now counted: auto recipe image generation,
  explicit image generation, auth session rejections, and URL-import failures
  emit a uniform `Handled failure` line (failure_kind + failure_signature) to
  the PostHog log pipeline, with the daily-triage queries documented in
  docs/prod-verification.md.
- ee01f04: Convert the remaining `.mjs` scripts to TypeScript run with tsx
  (#853): `packages/server/scripts/buildSsrBundle.ts` (invoked via `tsx` from
  `build:ssr`), the root `scripts/i18nDedupeCatalogs.ts` (invoked via `tsx` from
  the root `i18n:dedupe` script and both hosts' `i18n:extract` scripts), and the
  SSR test fixtures `fakeSsrBundle.ts` / `renderRecipes.ts`, which the server
  Jest suite loads directly. Behavior is unchanged; the built SSR bundles are
  still emitted as `dist-ssr/*.mjs`, and the SSR loader now resolves the sibling
  recipes bundle with the named bundle's own extension so the `.ts` fixtures and
  the built `.mjs` bundle both work. tsx was already a dependency of the root
  and server packages, so no dependency changes were needed.
- 428112d: Move eciperay to Node 26.3.0, the shared standard with the other
  repos: .nvmrc pins 26.3.0, CI and the Docker images run Node 26, and engines
  require >=26.0.0. This removes the npm EBADENGINE warning for
  pseudolocale@3.1.0, which requires Node >=24.
- 9f75cdd: Fix recipe image generation requesting 1536x1024 from the image model
  instead of 1200x1200, which gpt-image-2.5-flare rejects — this broke all
  automatic recipe image generation.
- 862a009: Fix URL imports producing empty instruction steps (#871): the
  schema.org parser now flattens HowToSection entries (the NYT Cooking shape,
  where steps nest in itemListElement) into real steps, drops instruction
  entries with no text instead of saving empty step rows, and counts an import
  that still ends up with no non-empty steps as a handled failure so it is
  visible in the production log pipeline instead of succeeding silently.
- bb6da7d: Fix URL import failing on Facebook Reels and TikTok videos: when a
  fetched page has no structured recipe data, the importer now falls back to the
  recipe text in the page's description (og:description / Twitter / meta
  description, or the description embedded in the page's data) through the same
  text-to-recipe extraction used for pasted-text imports, keeping the original
  URL as the source. Pages with neither structured data nor usable description
  text now fail with a specific error naming both missing sources instead of a
  generic one.
- 4f1d7ca: Instruction sections, ingredient groups, and step names — model,
  import, and export (#896 tranche 1): `Instruction` gains
  `kind: 'step' | 'heading'` plus `title: string | null` (a step's
  HowToStep.name), and `Ingredient` gains `kind: 'ingredient' | 'heading'`;
  heading rows carry their text in the existing body/name fields and occupy a
  normal ordering slot (migration 036, defaults only, no backfill). The
  schema.org importer now preserves structure instead of flattening it — named
  HowToSections emit heading rows, named steps keep their name as the title,
  nested sections become sibling headings — and the WPRM importer walks
  ingredient groups and instruction groups in DOM order emitting heading rows
  (card identity/count matching still counts only ingredient/step rows).
  `buildRecipeJsonLd` regroups consecutive step runs back into HowToSections
  with continuous step-only positions and step names, and omits ingredient
  headings from `recipeIngredient`. Flat-list consumers (scaling, print, version
  compare, AI ingredient linking, step timing, meal cook plans) skip heading
  rows; clone, form, and MCP round-trips pass kind/title through untouched. No
  visual change — DS rendering is tranche 2 (spudly/design-system#1081) and host
  wiring is tranche 3.
- fea9392: Fix URL imports mangling a text recipe yield to 4 servings (#897).
  The schema.org parser now extracts the count from common yield forms — a
  leading number ("24 cookies", "1 loaf"), ranges ("6-8 servings"), and "Makes
  12 muffins" — and only falls back to 4 when the source states no yield (or a
  yield with no number). The yield as stated is preserved in a new optional
  `yieldText` field on the recipe version (migration 034 adds
  `recipe_versions.yield_text`), carried through import, clone, and export, and
  shown by the display surfaces instead of a servings label: recipe list and
  home subtitles, the recipe detail overview at its base servings, the public
  recipe page, and the recipe JSON-LD `recipeYield`.
- 52d62d7: Map source category, cuisine, and keywords to tags on import (#898).
  The schema.org parser and the Claude fallback parser now carry the source's
  declared classification on `RecipeImport.sourceTagNames` (normalized, deduped,
  capped at 10), and import preparation resolves those names deterministically
  against the importing user's existing tags — matched tags attach ahead of the
  AI-selected tags, and unmatched values are dropped and logged to the PostHog
  log pipeline with the saved recipe's id for later review and backfill.
- 96c32a6: Store and show schema.org totalTime on imported recipes (#899): URL
  import now reads `totalTime` and stores it as `totalTimeMin` on the recipe
  version (migration 034), so a totalTime-only source no longer imports with no
  time info. The stored total is shown on the recipe detail page through the
  existing total-time label, used as the list-card time when no cook time is
  recorded, carried through edits, exports, and clones, and emitted as
  `totalTime` in the recipe JSON-LD.
- 4882102: Capture the source author name on URL import (#900). The schema.org
  parser now reads `author` — a Person/Organization object, an array of them, or
  a plain string — and carries the name through the import shape onto the
  recipe's provenance record (migration 035 adds `recipes.provenance_author`,
  following the #609 provenance pattern). The recipe detail attribution line
  credits the author alongside the linked source when one was captured: "Recipe
  from juliasalbum.com by Julia". Imports whose source names no author are
  unchanged.
- b90af92: Admin data quality: backfill missing recipe images from the queue
  (#903). The Data Quality page gains a Backfill all action for the whole
  no-image queue: a new admin-only endpoint processes the queue sequentially
  through the same auto-generation flow used at import (same model/size and
  once-per-recipe claim semantics, keyed to each recipe's owner) and reports a
  per-recipe outcome, which the page lists — attached recipes leave the queue,
  failed ones stay queued with their outcome visible. Per-entry Generate image
  failures are no longer silent either: the endpoint now answers non-2xx (502
  failed, 429 quota exhausted, 409 already attempted / image raced) carrying the
  outcome, so the page surfaces its error alert instead of a 200 that read as
  success.
- Updated dependencies [464747e]
- Updated dependencies [ff30272]
- Updated dependencies [13a9b2d]
- Updated dependencies [60c87fc]
- Updated dependencies [9eb3cb7]
- Updated dependencies [68e6b69]
- Updated dependencies [b1a6141]
- Updated dependencies [428112d]
- Updated dependencies [02dd754]
- Updated dependencies [5eb3a40]
- Updated dependencies [a04530e]
- Updated dependencies [4f1d7ca]
- Updated dependencies [fea9392]
- Updated dependencies [52d62d7]
- Updated dependencies [96c32a6]
- Updated dependencies [4882102]
- Updated dependencies [b90af92]
- Updated dependencies [758687c]
- Updated dependencies [c8768d9]
- Updated dependencies [34ac309]
  - @eciperay/client@1.36.4
  - @eciperay/types@1.36.4
  - @eciperay/mcp-server@1.36.4

## 1.36.1

### Patch Changes

- b43c6b9: Enable SSR in preview environments: set `SSR_PUBLIC_RECIPE` and
  `SSR_RENDERER_BUNDLE_PATH` in `fly.preview.toml` and `fly.review.toml` so the
  persistent preview and PR review apps serve the server-rendered public recipe
  routes (matching production's `fly.toml`) and release sweeps can exercise them
  before production.
- 71bd728: Instrument the session token-rejection path with privacy-safe
  telemetry (#805 step 1): the server auth lookup now logs the classified
  rejection reason (session_missing vs a plain Supabase 401/403, plus the
  Supabase error name/status/code — never the token) to the PostHog log
  pipeline, and the client session lifecycle logs the classified reason
  (invalid/expired vs missing authorization, with the API status/code) via
  analytics before the token-rejection sign-out, so the next post-deploy
  sign-out names why the session was rejected.
- 27cd2ad: Adopt the single-search DS release (@spudly/ui 16.2.0, DS #973): the
  header search is now the one search field for recipes — it carries the
  placeholder and the inline search-syntax help trigger (the #611 grammar,
  supplied as host data from @eciperay/client's new `recipeSearchHelp`), and
  submitting it from any page navigates to /recipes with the query applied
  (#829's host half). The recipes page no longer renders or receives its own
  search field or filter controls: filtering lives in the search query's syntax,
  which the server already parses. Host page-level search/filter wiring is
  removed from the web RecipesPage (both variants), the app RecipesListView, and
  the SSR recipes-page builders; the SSR shell supplies the header search's
  placeholder and help data in the server render.
- 9fc6405: Request AI-generated recipe images at 1200x1200 from the new default
  image model (`gpt-image-2.5-flare`; `OPENAI_IMAGE_MODEL` still overrides it)
  and validate the returned image's dimensions with sharp before storage — a
  return that is not exactly 1200x1200 (or cannot be decoded) now fails the
  generation instead of being stored.
- 050ee76: Fix the owner of a recipe getting the guest form on the public
  permalink route (#825): the public recipe response now carries a
  viewer-relative `viewerIsOwner` flag (set only when the authenticated viewer
  owns the recipe — the payload still never names the owner), and the web recipe
  page upgrades a flagged owner to the owner form from the public data itself,
  instead of falling back to the guest form whenever the authenticated detail
  fetch settles without the recipe. Non-owners and signed-out visitors keep the
  guest form unchanged.
- 59b8c67: Fix recipe search fuzzy matching pairing unrelated short ingredient
  names (#827): ingredient fuzzy matches are now word-level and length-aware —
  an ingredient word must be within one character of the query word's length at
  the normal trigram threshold, or clear a strong 0.5 similarity on its own — so
  searching "salmon" no longer returns every recipe that lists salt
  (similarity('salt', 'salmon') ≈ 0.33), while title typo tolerance ("chiken" →
  chicken) keeps working. The relevance similarity bonus uses the same
  length-windowed ingredient words.
- 69f71a5: Admin data-quality queue (#831): a new admin-only aggregate endpoint
  (`GET /admin/data-quality`, behind `requireAdmin`) lists recipes across all
  users with warnings or missing data — warnings computed with the shared
  `recipeWarnings` module (now importable server-side via the
  `@eciperay/client/recipeWarnings` subpath), plus no-image, no-provenance, and
  never-linked flags — and admin action endpoints run the in-page fixes:
  generate image (the existing `autoGenerateRecipeImage` flow, metered to the
  owner), run the deterministic + AI linking pass and persist its links, set
  provenance (the #609 validation, now including an explicit `unknown` source
  that satisfies the provenance requirement), AI reword of description +
  instructions landing as a new activated recipe version (private recipes only),
  and make-public (refused until provenance is set). The client gains an `admin`
  API module and an `adminDataQuality` query key for the web host page, whose
  @spudly/ui composition is tracked in spudly/design-system#1001.
- 7a67b39: Add a search golden set (#841): a fixed recipe corpus plus a fixed
  query list with expected hits and known non-matches, run in the server test
  suite through the real list-query SQL against a real Postgres (PGlite) with
  the real pg_trgm `similarity()` — never a mock. The corpus pins the #827
  artifacts (searching "salmon" must not return salt-only recipes; lime/melon
  must not match "lemon") alongside the typo-tolerance hits that must keep
  working ("chiken", "lemmon"), so new fuzzy or threshold changes have to keep
  the corpus green.
- Updated dependencies [71bd728]
- Updated dependencies [27cd2ad]
- Updated dependencies [3a29eca]
- Updated dependencies [050ee76]
- Updated dependencies [69f71a5]
- Updated dependencies [88a66c5]
- Updated dependencies [61b3c06]
  - @eciperay/client@1.36.1
  - @eciperay/types@1.36.1
  - @eciperay/mcp-server@1.36.1

## 1.36.0

### Patch Changes

- 485e0ca: /recipes now serves a complete HTML document (#793): the SSR render
  streams inside the built SPA document, so the client bundle loads and takes
  over instead of leaving a scriptless fragment. The design system's
  AppShellPage header is server-rendered on /recipes and on public recipe pages,
  in both signed-out and signed-in variants. The web client dual-writes its
  Supabase session to a cookie (localStorage remains the client store), which
  lets the server authenticate document navigations and render personalized SSR
  — your recipes, shared-with-me, and the admin-aware nav — with private,
  no-store caching; anonymous renders keep the short public cache.
- @eciperay/client@1.36.0
  - @eciperay/mcp-server@1.36.0
  - @eciperay/types@1.36.0

## 1.35.0

### Minor Changes

- caf2177: Discovery models, server core (#622, tranche 1): migration 030 adds
  `saved_recipes` (bookmark saves), `recipe_disinterest` (hard hide — excluded
  from every discovery surface until unhidden), `user_follows`, and
  `recipe_interest_signals` (soft engagement signals from Stephen's approval
  amendment: dwell/engagement records interest, not a save; a quick swipe-past
  records disinterest, not a hide). New authenticated `/discovery` routes cover
  save/unsave, hide/unhide plus the hidden list, follow/unfollow plus the
  following list, recording an interest signal, and a discovery feed query that
  excludes the requester's hidden recipes, respects recipe visibility (public
  only), and ranks followee-authored, followee-saved, and followee-highly-rated
  recipes and interest-signaled recipes higher while deprioritising recipes the
  requester last signaled quick disinterest in.
- 799cdba: Family sharing, server core (#617, tranche 1): owners can designate
  one other account for family sharing via GET/POST/DELETE
  /account/family-sharing. A standing family_share_grants row gives the
  recipient view/clone access to the owner's whole recipe library — existing and
  future recipes, private included — through the central share-access check, and
  the Shared With Me list unions family-shared recipes with a `family` marker
  (an individual grant wins the badge when both exist). Revoking the designation
  deletes the row and ends family access immediately; per-recipe grants are
  unaffected. Account export now includes family share designations.
- e7d6339: Recipe search now speaks GitHub-style syntax: plain words match the
  title, description, or an ingredient name, and the search box accepts quoted
  phrases, field qualifiers (`title:`, `desc:`, `ingredient:`, `tag:`), negation
  (`-ingredient:peanuts`), scope qualifiers (`is:public`), and numeric
  comparisons (`calories:<600`, `rating:>=4`) — identically across your recipes,
  shared-with-me, and public discovery.
- f3ffa78: Cook-mode per-step ingredients, data/API tranche (#643): instructions
  gain `ingredientReferences` — the ordered IDs of the same version's
  ingredients each step uses (Mealie-style references; the flat ingredient list
  stays canonical for scaling, shopping, and nutrition). Migration 033 adds the
  `instructions.ingredient_references` JSONB column (empty array for legacy
  recipes, which keep rendering the full list). Recipe detail, public detail,
  and version detail responses now include the references; create/edit/clone/
  import/export write paths round-trip them, ingredient IDs supplied on input
  are preserved across version rewrites so references never dangle, clones carry
  both ingredient IDs and references over, and a write whose references name
  ingredients outside the version is rejected.
- 7ee7ff6: Net carbs (carbs − fiber) now render beside total carbs everywhere a
  recipe's carbs are shown: the recipe-detail nutrition rows, recipe card/list
  summaries, meal and meal-plan totals and per-day rows, and meal member lines
  on web and native. Net carbs is omitted where fiber is unknown — including
  meal/plan totals when any contributing recipe's fiber is unknown (aggregate
  fiber now propagates unknown instead of treating it as zero) — and plan/meal
  totals compute it from the summed carbs and fiber via the one canonical
  helper.
- 8b6dd07: Track recipe provenance at creation (#609, tranche 1): migration 029
  adds `recipes.provenance_source`/`provenance_detail` with a backfill from each
  recipe's first version; the shared save path now derives and validates
  provenance from the creation path (URL imports must record a valid source URL)
  and applies public-by-default visibility for new recipes (shared clones and
  unattributed `other` stay private). Recipe detail responses now carry the
  recipe's provenance.
- 3ac1d11: Remove the recipe status entirely (#610, tranche 2): recipes no
  longer carry an idea/evolving/perfected/abandoned status. The `RecipeStatus`
  type and the status field are gone from `@eciperay/types` recipe inputs and
  details, recipe detail pages and cards no longer show a status badge, the
  recipe forms and the recipe-list status filter no longer offer a status
  control, and the `PATCH /recipes/:id` status endpoint is removed. Because
  perfected/abandoned no longer lock a recipe, every recipe stays editable, and
  version activation follows the cook-log/archived rule only. The server drops
  the `recipes.status` column (migration 030), and the MCP recipe-update payload
  no longer carries a status field.
- 81d315f: Recipe tips UI (#635, tranche 2): the recipe version edit form (web
  and native) gains a repeatable tips editor — add, edit, reorder, and remove
  the version's tips, saved through the normal version save path — and the
  recipe detail now shows the version's tips at the bottom of the overview.
  `RecipeDetail` gains the displayed version's `tips` (the server detail mapping
  now carries the active version's list, and viewing another version overlays
  its tips), so the detail hosts pass them to the design system's
  `cookingTipLabel` line under Start Cooking. @spudly/ui 14 carries only the
  singular label, so multiple tips render as one italic line with each tip's
  "Tip: " lead-in preserved, in array order; a plural DS prop (one line per tip)
  remains a design-system follow-up.
- ed6abf2: Recipe version tips, data/server/MCP (#635, tranche 1): a recipe
  version now carries a list of short authored cooking tips.
  `RecipeVersionDetail` gains `tips: string[]` and the version/recipe inputs
  gain optional `tips`, stored in a new `recipe_versions.tips` JSONB column
  (migration 033, default empty). Version create/update/clone/restore paths read
  and write the list — each tip capped at 280 characters, at most 10 per
  version, empty entries dropped — and bulk export/import records carry it. The
  MCP `create_recipe` and `update_recipe` tools accept a `tips` list (updates
  replace the stored list and, like ingredient/instruction changes, require a
  versionId). The edit-form UI and detail-page display land in later tranches.
- 7075f8b: Simplify recipe versioning (#610, tranche 1): an edit that branches
  from the active version now becomes the current version in the same
  transaction by default, so editing the current recipe goes live immediately
  (an explicit `activate: false` still keeps the branched version as a draft;
  draft-version in-place edits are unchanged). Edits also accept an optional
  `changeSummary` naming the edit, stored on the branched version's
  `change_summary` for internal version tracking; `RecipeVersionInput` in
  `@eciperay/types` gains the optional `changeSummary` field.
- a974118: Recipe search now tolerates typos and ranks by relevance: free-text
  words of four or more characters also match on trigram similarity against
  recipe titles and ingredient names (backed by a new `pg_trgm` migration), so
  "chiken" finds chicken recipes without flooding exact-match results, and while
  a search is present with no explicit sort chosen, results order
  best-match-first — title and whole-word matches above ingredient, description,
  and fuzzy matches. An explicit sort (newest, rating, satiety, calories) still
  wins, identically across your recipes, shared-with-me, and public discovery.
- aa849a6: "Show less like this" (#623): a new soft negative signal for
  discovery. Migration 032 adds `recipe_show_less` (user + source recipe,
  mirroring the hard-hide `recipe_disinterest` shape). Choosing "Show less like
  this" on a recipe records it as a source, and the discovery feed now
  down-ranks other recipes similar to a source — sharing a tag or the same
  author — by 2 points per matching source, capped at 6, so similar recipes
  appear less often but are never removed. The source recipe itself is not
  penalised, an explicit save or cook of a recipe cancels its penalty, and hard
  hide still excludes outright. New authenticated routes
  (`POST`/`DELETE /discovery/recipes/:id/show-less`, `GET /discovery/show-less`)
  back a new Settings "Show less like this" list in the web and native profile
  screens, next to Hidden recipes, where each entry can be undone — entries
  persist until undone, with no decay. The card-menu action itself is pending a
  design-system slot for discovery-card actions (the DS discovery item carries
  no action props today); the client API (`eciperay.discovery`) ships ready for
  it.
- caf3abb: Tag management is admin-only (#621, option B): migration 031 adds a
  `users.is_admin` boolean (default false) that defines admin. A new server
  `requireAdmin` middleware gates `POST /tags`, `PATCH /tags/:id`, and
  `DELETE /tags/:id` with 403 for non-admins, while `GET /tags` stays available
  to every signed-in user (tag pickers and filtering read it; recipe save
  resolves tag names server-side and is unaffected). The new `GET /auth/me`
  profile response exposes the server-computed `isAdmin` flag on the shared
  `User` type and client auth API. On web, the Tags nav entry is hidden for
  non-admins and the `/tags` route redirects non-admins to `/recipes`; on
  native, the Tags screen is not registered and the profile Tags link is hidden
  for non-admins. On web, a failed profile load renders through design-system
  composition only (the DS error page in the admin guard; a DS header retry
  action in the signed-in shell) — no app-styled error panels.
- 1af3b9b: Unified browse route (#622, tranche 2a, reworked 2026-11-21): there
  is ONE unified, auth-aware browse page and it lives at /recipes only —
  /discover is removed entirely (no route, no redirect, no sitemap entry). A
  signed-in viewer sees the personalized unified browse (own recipes with
  preferred placement plus the embedded public discovery feed) at /recipes; a
  signed-out viewer sees the public browse at the same URL. The server
  server-renders /recipes with the public browse content and its SEO head
  (canonical /recipes), and the client takes over at the same URL, applying
  signed-in personalization once auth resolves. The client package gains
  recipeListDisplay / resizedImageUrl subpath exports so the server SSR
  view-model shares the web host's formatting helpers.

### Patch Changes

- 49b1687: Add the #609 tranche-3 MCP provenance/visibility fields:
  `create_recipe` now requires a provenance source type (detail optional —
  source URL for `import_url`, cookbook identification for
  `import_cookbook_photo`, free text for `other`) and accepts an optional
  visibility override; `update_recipe` can record provenance and set visibility
  on existing recipes. The REST API gains the matching surface — `POST /recipes`
  accepts declared provenance/visibility (validated by the same per-type rules
  as the derived path, with the provenance-based public-by-default visibility
  when no override is given) and a new owner-scoped
  `PATCH /recipes/:id/provenance` records provenance after creation; visibility
  updates go through the existing sharing endpoint with its plan and
  publishing-consent gates.
- 53c140a: Ingredient lists auto-sort by instruction order (#643 amendment
  tranche, Stephen's 2026-11-21 plan of record): a new shared
  `sortIngredientsByInstructionUse` in `@eciperay/client` orders ingredients by
  the first instruction step that references them (via the stored
  `ingredientReferences`), with ingredients no step references keeping their
  relative position after the referenced ones. Recipe detail (web, app, guest,
  and the public/SSR page), the cook-mode full-list panel, and the print view
  now present ingredients in that order; a recipe with no stored links keeps its
  previous list order exactly. The flat ingredient list stays canonical for
  scaling, shopping lists, and nutrition.

  Drag-and-drop reordering of the ingredient list is removed — auto-sort
  replaces it. The web recipe form no longer renders a drag handle for
  ingredient rows and excludes them from the drag container (instruction
  reordering is untouched), and both the web and native edit forms display
  ingredient rows in auto-sort order and save them in that order, so the
  persisted `sortOrder` follows first use on every save.

- a34a19b: Add the deterministic ingredient-to-instruction matcher (#643 tranche
  2a): normalized, preparation-word-tolerant, singular/plural-tolerant text
  matching that proposes the baseline `ingredientReferences` link map for a
  recipe version, plus the list of ingredients no step referenced.
- b67a32b: Add the AI ingredient-linking pass (#643 tranche 2b):
  `POST /recipes/:id/ai/link-ingredients` takes a version's ingredients and
  instructions, seeds Claude with the deterministic matcher's baseline map, and
  returns a validated proposal — the union of matcher and AI links, with
  collective/pronoun references ("add the vegetables") completed by the model,
  unknown ids dropped, and unreferenced ingredients reported. Proposals are
  never stored silently; the author accepts them through the normal save path.
- 553e65f: Fix saving a recipe version with ingredient links failing with an
  Internal Server Error (#729): the server's ingredient-reference validation
  unwrapped the database result incorrectly (`rows.map is not a function` on the
  pg QueryResult), so any save carrying `ingredientReferences` rolled back with
  a 500. The validation now reads the result's `rows` properly, and the editor's
  ingredient-link summary strings (step link summaries, unreferenced-ingredient
  warning, link dialog) are extracted into the Lingui catalogs so they render as
  text instead of literal message placeholders.
- 8f67ccf: Fix authenticated requests failing when the Postgres session-mode
  pooler is exhausted (#736): when the auth-time user upsert is rejected with
  `EMAXCONNSESSION`, `upsertUserRecord` now falls back to a single lightweight
  lookup by `supabase_uid` and returns the existing user row when one exists, so
  returning users are not errored by momentary pooler saturation. Genuine first
  logins with no existing row still surface the original pooler error rather
  than silently skipping user creation.
- 9ddf19f: Fix recipe version creation failing with `ingredients_pkey` (#737):
  `cloneVersionChildren` copied source ingredient IDs verbatim when cloning a
  version, colliding with the source rows' primary keys. Cloned ingredients now
  receive fresh IDs via an old-to-new mapping, and each cloned instruction's
  `ingredient_references` are remapped through that mapping so they resolve to
  the cloned version's own ingredients.
- 4981240: Fix version saves crashing with
  `TypeError: rows.map is not a function` (#738):
  `assertReferencesBelongToVersion` now normalizes its ingredients-lookup
  result, accepting either a pg QueryResult (`{rows}`) or a bare rows array, so
  reference-carrying saves no longer throw a TypeError when the query function
  resolves with the non-QueryResult shape. A reference to another version's
  ingredient still throws the explicit contract error from #643.
- 8192961: The consent preferences page (`/privacy/consent`) now carries a
  `noindex, nofollow` robots directive from the shared page-head builder: the
  client head renders it, and the server injects the same directive into the
  served HTML for that path, so crawlers are told not to index the utility page
  even without executing JavaScript. It remains excluded from the sitemap, and
  the public pages and public recipes stay indexable.
- 5e44be4: Adopt @spudly/ui 16.0.0 across the web, app, client, and server hosts
  (#610 tranche 4): DS 16 removes recipe status entirely from RecipeDetailPage
  and RecipesPage (DS #955), so the recipe detail hosts no longer pass the
  placeholder `status` prop — recipes render with no status badge — and the
  server's SSR browse-page props no longer pass the status filter
  (`statusFilter` / `onStatusFilterChange` / `showStatusFilter`), so the browse
  page renders no status filter. The Mark perfected / Abandon affordances no
  longer exist in the DS page; the hosts carried no wiring for them (the
  lifecycle block already carried only the tweak actions). The other @spudly/ui
  16 additions (optional provenance, share-text, month-view, and warnings props
  for #609 / #749 / #646 / #643) are deliberately not adopted here — those
  tranches stack after this one.
- 4ee9f5e: Recipe images now load through a generic on-the-fly image resizer:
  the server serves bucket-cached resized variants at a requested width (aspect
  preserved, original format kept, immutable cache headers, original-image
  fallback on any failure), replacing a recipe image deletes its cached
  variants, and recipe cards, discovery/home thumbnails, the recipe detail hero,
  and the public recipe page request appropriately sized images instead of
  full-size originals.
- 6636372: Enforce the #609 tranche-2 import-pipeline conditions: URL imports
  never assign the source site's photograph to the imported recipe, importers
  extract structured recipe fields only (no headnote/intro narrative), and any
  narrative description prose that survives a URL, text, or image import is
  rewritten in different words by an AI cleanup pass at import time — describing
  the dish itself only, with stories and source-author narrative stripped — or
  dropped entirely when the rewrite fails, so verbatim source prose is never
  saved.
- e154dc8: Meal plans can now be created empty: the meal plan input schema no
  longer requires at least one entry, matching the details-only plan form (#646
  tranche 1) — creating a plan saves it empty and entries are added on the
  plan's view page. Previously the create was rejected with "Validation failed"
  and the form never left the create page.
- 89c1228: Meal Plans list no longer loads full plan details per plan:
  `GET /meal-plans` now builds plan summaries (including entry counts,
  nutrition, and goal progress, identical to before) from a small constant
  number of batched queries instead of a sequential per-plan, per-entry N+1, so
  the list stays fast no matter how many plans and entries a user has.
- 74ac76c: Nutrition goals: the carbs goal now evaluates net carbs (total carbs
  minus fiber, following the #613 derivation) instead of total carbs. When fiber
  is unknown for the aggregated nutrition, the carbs goal progress is omitted
  rather than compared against total carbs. Stored goal values are unchanged and
  now mean net carbs.
- 9b5cb59: Public recipe loads now return a clean not-found for a non-UUID
  recipe id instead of surfacing a Postgres "invalid input syntax for type uuid"
  error: `loadPublicRecipe` validates the id before querying, so both
  `GET /api/public/recipes/:id/:slug` and the server-rendered
  `/recipe/:id/:slug` page answer 404 for malformed ids such as
  `/api/public/recipes/999999999/no-such-recipe`.
- Updated dependencies [28cf429]
- Updated dependencies [ef687d3]
- Updated dependencies [49b1687]
- Updated dependencies [53c140a]
- Updated dependencies [2474422]
- Updated dependencies [00a4cf7]
- Updated dependencies [0c30f0b]
- Updated dependencies [5366e11]
- Updated dependencies [5135388]
- Updated dependencies [56972a8]
- Updated dependencies [0b9bb79]
- Updated dependencies [12c9deb]
- Updated dependencies [553e65f]
- Updated dependencies [55433ed]
- Updated dependencies [fe08fa3]
- Updated dependencies [8192961]
- Updated dependencies [caf2177]
- Updated dependencies [148e4c1]
- Updated dependencies [6f94a5a]
- Updated dependencies [5e44be4]
- Updated dependencies [2219153]
- Updated dependencies [695ba21]
- Updated dependencies [799cdba]
- Updated dependencies [9ff732c]
- Updated dependencies [4c529b9]
- Updated dependencies [4ee9f5e]
- Updated dependencies [f3ffa78]
- Updated dependencies [e154dc8]
- Updated dependencies [7ee7ff6]
- Updated dependencies [506a166]
- Updated dependencies [8b6dd07]
- Updated dependencies [3ac1d11]
- Updated dependencies [81d315f]
- Updated dependencies [ed6abf2]
- Updated dependencies [7075f8b]
- Updated dependencies [98e8e7c]
- Updated dependencies [8e662cd]
- Updated dependencies [aa849a6]
- Updated dependencies [caf3abb]
- Updated dependencies [1af3b9b]
- Updated dependencies [c4d3376]
  - @eciperay/client@1.35.0
  - @eciperay/types@1.35.0
  - @eciperay/mcp-server@1.35.0

## 1.34.4

### Patch Changes

- 2a252b0: Adopt @spudly/ui 10.0.0 and supply the Eciperay voice at the app
  root: shared design-system screens and controls now speak in Eciperay's own
  warm, encouraging voice — plain where a label should be plain, and plain in
  errors — on both web and native. The temporary ScreenContainer patch is gone,
  replaced by the design system's durable fix.
- 6ffeb33: Fix imported recipes never getting an auto-generated image: the
  auto-image trigger now fires from the shared save layer, so imports (URL,
  text, photo, bulk, and AI create sessions), accepting an import, and AI
  tweak-created versions all generate an image for imageless recipes. A failed
  or quota-blocked generation attempt no longer burns the recipe's one attempt —
  a later save can retry.
- b2f49e6: Allow servings-to-eat of 0 and fractional servings (such as 0.5 or
  1.5) for meal members, direct ingredients, and meal-plan recipe entries, so an
  entry someone eats none of — or only part of a serving of — no longer has to
  be entered as a whole serving. Nutrition now scales by the exact amount eaten:
  an entry set to eat 0 contributes nothing, and eating half a serving
  contributes half.
- 526150f: Allow servings-to-cook of 0 for meal members and meal-plan recipe
  entries, so a leftover meal cooks nothing and no longer inflates the shopping
  list. Shopping-list generation skips 0-cook entries, and the editors let 0 be
  entered with servings-to-eat staying positive.
- 6059349: Meal plan entries can carry a calendar day, and the meal plan detail
  views (web and native) now render the week view: one column per day of the
  plan's range with per-day totals computed from servings eaten. Entries without
  a day group under the plan's first day; plans with no dates keep the flat
  entry list.
- 48b855e: Share a link instead of the recipe: tapping Share on a recipe now
  shares its Eciperay link (with the recipe title) rather than the full recipe
  text, and never links to the source the recipe was imported from. The link
  works even for private recipes — opening it shows the full recipe to a guest
  with a sign-in option, and a signed-in recipient finds the recipe under
  "Shared with me". Private recipes stay private without the link: a guest, or a
  signed-in recipient who does not already hold a share grant, needs a valid
  link to open one. Sharing again never revokes links already sent — only
  rotating the link does, and rotation revokes the old links, not a recipient's
  existing share grant. Returning a recipe to private revokes both its issued
  links and its existing share grants.
- df6ddd8: Fix "Tweak with AI" failing with a generic 502 when approving a plan
  on long imported recipes: the implement step now gets a larger token budget
  (16384 instead of 4096), a response that still truncates returns a specific
  "Recipe too large to implement in one pass" error instead of the generic
  failure, and tweak planning/implementation failures are now logged with the
  session and recipe ids so the next failure is diagnosable.
- Updated dependencies [b1c387e]
- Updated dependencies [bb690d4]
- Updated dependencies [14b44b2]
- Updated dependencies [2a252b0]
- Updated dependencies [b2f49e6]
- Updated dependencies [526150f]
- Updated dependencies [6059349]
- Updated dependencies [48b855e]
  - @eciperay/client@1.34.4
  - @eciperay/mcp-server@1.34.4
  - @eciperay/types@1.34.4

## 1.34.3

### Patch Changes

- b645447: Meal and meal-plan entries now split servings into servings to cook
  and servings to eat (#363): meal recipe members and direct meal ingredients,
  and meal-plan recipe entries, each carry `servingsToCook` and `servingsToEat`
  (eat defaults to cook). Meal and plan nutrition is computed from what is
  eaten, while the plan shopping list scales by what is cooked; meal and plan
  detail surfaces show both numbers per entry, and the plan detail gains the
  weekly totals / daily averages band over the eaten totals. The MCP meal and
  meal-plan tools accept and return both fields. Note: the design-system meal
  and meal-plan forms (9.2.x) expose a single servings stepper, which edits
  servings to cook — servings to eat follows it while the two are equal and is
  otherwise preserved — so setting a distinct servings-to-eat in the web/native
  forms awaits a design-system companion.
- 1fad320: URL imports that fall back to the Crawlbase proxy now log one
  token-free structured line per fallback attempt (direct status, proxy status,
  the origin's original-status, and the error class — timeout, network, or
  HTTP), and a page that fetches but contains no readable recipe logs its
  parse-stage outcome the same way, so a failed fallback like the
  browneyedbaker.com import (#497) is diagnosable from server logs instead of
  surfacing only as a generic fetch failure. The lines go to both the stdout
  logger and the PostHog serverLog pipeline, a fallback skipped for a missing
  token logs its own `skipped` outcome, and the startup environment log now
  reports whether `CRAWLBASE_TOKEN` is set (presence only, never the value). The
  proxy request budget rises from 30s to 90s, matching the Crawlbase client
  default, so a slow proxy success is no longer discarded as a timeout. Test:
  block a recipe page so both direct fetches are refused, let the proxy succeed,
  refuse, report a blocked original-status, and time out in turn, and confirm
  each outcome class appears in the server log with no token present.
- 1ba5a4a: Daily nutrition goals are now min/max ranges instead of single
  targets (#521): each of calories, protein, carbs, fat, and satiety carries an
  optional `Min` and `Max` (either may be left blank), saving rejects a min
  above its max, and meal-plan goal progress bands the per-day average (or plan
  total) against the range — below the min is "Below goal", above the max is
  "Above goal", inside (or on the unset side) is "On track" — with rows reading
  `actual / range · band` (e.g. `1,940 / 1,800–2,200 · On track`,
  `128 / at least 110 · On track`, `2,300 / up to 2,200 · Above goal`). Existing
  single goals migrate without changing anyone's bands: macro goals become
  90%–110% of the old value and a satiety goal becomes a min at the old value.
  Account export carries the new range shape.
- 721d643: QA polish rollup from the 1.34.2 finalization sweep (#498, items 1,
  2, 3, 5; item 4 is tracked in the design system):

  - Meal counts: meal and meal-plan payloads now carry a recipe-only
    `recipeCount` alongside `memberCount` (which still counts direct ingredients
    too), and the web meal-plan detail and meals hub subtitles use it — a meal
    of 1 recipe + 1 direct ingredient now reads "1 recipe" instead of "2
    recipes".
  - Text and URL imports no longer drop the preparation word: for "3 carrots,
    chopped" the qualifier lands in the ingredient's notes. The Claude import
    prompt now instructs qualifier → notes, and a deterministic post-parse step
    shared with the schema.org parser splits a trailing comma-separated
    preparation qualifier (chopped, diced, minced, divided, to taste, …) into
    notes whenever notes is empty.
  - Permalinks: the recipe detail response returns the stored slug verbatim
    (pinned by regression tests on the server DTO and the client permalink
    builder), so a stored slug carrying a numeric suffix displays exactly as
    stored in the Sharing section.
  - Discover bylines: public recipes whose author has no display name no longer
    show a "By Anonymous" byline — the byline is omitted entirely on the web
    Discover page, the web Recipes page, and the app's Recipes list, leaving
    just the discovery meta line.

  Test: unit tests per fix — server meal-detail/plan-detail counts (recipe-only
  vs total members), ingredient-parser and Claude-parse tests including the
  exact "3 carrots, chopped" case for both import paths, schema.org WPRM
  card-matching normalization, server DTO and client permalink tests rendering a
  suffixed slug verbatim, and web/app list tests asserting the byline is omitted
  (and "Anonymous" never appears) for a nameless author.

- 9a42977: Complete Google Recipe structured data (#411): public recipe JSON-LD
  now includes totalTime, author, datePublished, recipeCategory/recipeCuisine
  and keywords from the displayed tags, and per-serving nutrition; Discover
  emits an ItemList of its listed public recipes. Recipe authors control the
  name shown on their published recipes from their profile (name + show/hide),
  backed by a new `show_author_on_public_recipes` user setting that gates the
  author name on public recipe payloads.
- Updated dependencies [b645447]
- Updated dependencies [233bc5e]
- Updated dependencies [1ba5a4a]
- Updated dependencies [721d643]
- Updated dependencies [9a42977]
  - @eciperay/types@1.34.3
  - @eciperay/client@1.34.3
  - @eciperay/mcp-server@1.34.3

## 1.34.2

### Patch Changes

- 2e4e169: Saving a recipe without an image now generates one automatically
  (#407): on any save (create or edit, from web, app, or MCP) of a recipe that
  currently has no image, the server generates an image with the existing AI
  generation machinery and attaches it — asynchronously, so the save never waits
  on or fails because of generation, and at most once per recipe. Recipe photos
  can now be replaced but no longer deleted: the Remove image action is gone
  from the web and app recipe forms, so once a recipe has an image it keeps one.
- 5bc4ecc: URL imports now fall back to the Crawlbase proxy when the direct
  fetch fails (#476): the direct fetch (including the browser-header retry for
  bot refusals) runs first, and Crawlbase is used only after it fails — whether
  the site blocked the request or the fetch otherwise failed (for example a 404,
  500, or timeout) — so proxy tokens are spent only when the direct fetch does
  not succeed. When the optional `CRAWLBASE_TOKEN` Fly secret is not set,
  imports behave exactly as before.
- bc4ae95: Text recipe imports can no longer hang indefinitely (#492): every
  awaited stage of POST /api/recipes/import/text — the AI parse, recipe
  preparation, the save, and the imported-image download/upload — now has an
  explicit time bound. A stage that breaches its bound fails fast with a
  retryable 504 error (or, for the image stage, completes the import without an
  image) instead of holding the response past the caller's timeout; a
  preparation timeout refunds the AI call, and a save timeout resolves the
  transaction's real outcome before answering.
- 8f1506d: Meals now show and edit their direct ingredients on the web (#362
  tranche 2): the meal detail page renders direct ingredients in their own
  Ingredients section (quantity, servings, and nutrition scaled to the entry's
  total contribution; rows are plain rows, never links), the meal form gains an
  ingredients section for adding, editing, and removing direct ingredients
  (name, quantity, unit, entry servings — validated by the host at save time),
  and a meal plan's shopping list now includes the meal's direct ingredients at
  their entered quantity scaled by how many times the plan includes the meal.
  Shopping-list sources for direct ingredients carry a null recipe id/title,
  since the ingredient belongs to the meal itself. Native and MCP parity remain
  tranche 3.
- 99ef1b0: SEO foundations (#414): every page now draws its title, description,
  canonical URL, and Open Graph / Twitter values from one shared head config in
  @eciperay/client — full social cards for public pages (home, Discover, public
  recipes, privacy, terms), title + noindex only for authenticated pages, and no
  share image emitted when a page has none. The sitemap now includes the static
  public pages alongside public recipes and is cached for five minutes with a
  matching Cache-Control header, and robots.txt now disallows every
  authenticated and app-internal path (meals, meal plans, pay, and the rest)
  while allowing the public pages and referencing the sitemap.
- Updated dependencies [717a009]
- Updated dependencies [8f1506d]
- Updated dependencies [99ef1b0]
  - @eciperay/client@1.34.2
  - @eciperay/types@1.34.2
  - @eciperay/mcp-server@1.34.2

## 1.34.1

### Patch Changes

- Updated dependencies [6c51c21]
  - @eciperay/mcp-server@1.34.1
  - @eciperay/client@1.34.1
  - @eciperay/types@1.34.1

## 1.34.0

### Patch Changes

- 912dcd2: In the mobile app, an invalid or expired session token during the
  authenticated-session lifecycle now ends in the normal signed-out flow instead
  of surfacing as an unhandled error. A transient authentication-service outage
  no longer signs out a still-valid session (the server answers 503 for a
  transient token lookup failure instead of 401, and the unavailable lookup is
  logged server-side so the outage is visible to operators).
- 1bf5611: Condensed nutrition now shows all five values — protein, carbs, fat,
  calories, and satiety score — wherever a summary nutrition line appears:
  recipe list and shared-with-me cards, the Recipes page rows, public discovery
  cards, meal and meal-plan totals, meal-plan entry lines, and the per-recipe
  member line on a meal's detail page. Previously the condensed lines showed
  only calories, protein, and satiety (recipe cards showed satiety alone), so
  carbs and fat required opening the full nutrition detail. Each value appears
  only when it is known for that recipe; a recipe whose nutrition is still
  pending keeps the existing pending/placeholder satiety wording.

  Meal and meal-plan totals are also corrected: recipe macros are stored per
  serving, but the aggregation scaled them by servings ÷ recipe servings, so a
  meal using a recipe's full serving count showed one serving's macros as the
  total. Totals (and the satiety scores derived from them) now multiply the
  per-serving macros by the servings used; the whole-recipe prepared weight
  keeps its fraction scaling. Meal totals, plan totals, per-day averages, and
  nutrition-goal progress figures all reflect the corrected totals.

- f19b8b6: Meal and meal-plan writes are now protected against silent
  overwrites: the meal and meal-plan detail responses expose their `updatedAt`
  value as an `ETag`, and `PUT /meals/:id` / `PUT /meal-plans/:id` accept that
  value back — as an `If-Match` header or as an `expectedUpdatedAt` field in the
  request body. When the stored record has changed since the client's read, the
  PUT fails with `409` (`Meal has been modified since it was loaded` /
  `Meal plan has been modified since it was loaded`) and writes nothing, so the
  caller can re-read, re-merge, and retry. Clients that send no token keep the
  previous unconditional full-replace behavior.
- 8329874: Meal cooking mode no longer drops recipes from the combined cook plan
  (#346): buildMealCookPlan previously skipped any member recipe whose AI step
  timing was not 'ready' (generation failed or had not completed), so a
  multi-recipe meal silently presented only the recipes whose timing was ready —
  in the reported case, only the first recipe's steps ("Step 1 of 2"). Step
  timing is now treated as an estimate overlay only: every member recipe's steps
  are included in the plan, using stored durations or the existing five-minute
  default when none is stored, while the plan's timingStatus still reports
  'partial' or 'failed' when timing generation did not succeed for a recipe.
- ed4ff5e: Fix a recipe's status reverting to Idea after saving a draft version.
  Creating a draft from a Perfected recipe reopens it to Evolving and the
  version editor shows Evolving in its Status dropdown, but saving the draft
  silently reset the recipe's status to Idea: the version-save payload's status
  was stripped by the server's version-input validation, and the save then
  applied the create-path default. The version input now carries the editor's
  chosen status through to the save, and a version save that omits a status
  leaves the recipe's current status unchanged instead of resetting it. On the
  recipe detail page, a draft saved from a Perfected recipe now keeps the
  Evolving status the editor showed.
- f36abf3: An invalid or expired session token now ends in the normal signed-out
  flow instead of surfacing as an unhandled error. A transient
  authentication-service outage no longer signs out a still-valid session (the
  server answers 503 for a transient token lookup failure instead of 401), and a
  session the auth server reports as gone is treated as an invalid credential.
- 235177e: The server gains an opt-in fake Anthropic transport for QA
  environments, enabled by setting ECIPERAY_AI_FAKE=1. With the flag on, the
  Anthropic client answers from deterministic canned responses (recipe import
  parsing, tag selection, nutrition estimates, recipe descriptions,
  substitutions, step timing) instead of calling the real API, so the live
  Playwright QA suite exercises the AI-backed flows without consuming API
  credits (issue #336). The flag is off by default and production behavior is
  unchanged.
- 2ec90f2: Meal ETags no longer go stale when a member recipe changes: deleting
  a recipe now advances the `updated_at` of every meal that contained it, and a
  recipe edit — metadata-only (title, servings, image) or a full
  editable-version save — advances the member meals' `updated_at` atomically
  with the save. A meal's cached copy and its `If-Match` token therefore reflect
  recipe deletions and edits instead of silently matching the pre-change meal.
- cbdc21a: Meal plans with dates set no longer fail to create, update, or open:
  the server now handles the Date objects node-postgres returns for the plan's
  start/end date columns instead of throwing while building the response.
- 1ae8bed: Meal plans: saving a plan with start/end dates and loading the
  meal-plan list no longer fail with a 500 (#358, #360). Plan and meal
  timestamps are now returned as the ISO strings their types declare
  (node-postgres returns timestamptz columns as Date objects), a recipe with
  zero calories no longer throws out of the nutrition aggregation that plan and
  meal loads share, and creating or replacing a plan now writes the plan and its
  entries and reads the saved plan back in a single transaction, so a failed
  save cannot leave an orphan or partially emptied plan behind.
- b9331c9: A Perfected recipe can now be changed again: its detail page offers a
  Create draft action (web) / the Edit draft chip (app) that clones the locked
  active version into a new draft and opens it in the version editor. Creating
  the draft reopens the recipe to Evolving so the draft can actually be edited
  and saved, instead of the detail page offering no Edit control and the edit
  form failing with "Recipe cannot be modified in its current status". Abandoned
  recipes remain locked.
- 4f3d1b4: QA polish (#266): meal plan detail now labels its Nutrition goals
  figures with what was compared with your daily goals — the plan's per-day
  average when the plan has a valid date range ("Per-day average calories and
  protein for this plan…" caption on web, "(per-day avg)" row labels in the
  app), or the plan total for a plan without a valid date range, whose dates are
  optional and which the server compares by its whole-plan total ("Plan-total
  calories and protein for this plan…" caption on web, "(plan total)" row labels
  in the app) — so they no longer read as a wrong total next to "Plan total".
  Satiety is labelled a plan-wide score on both surfaces: it is computed from
  nutrient ratios, so it is neither a per-day average nor a plan total. Cook
  History entries can now be deleted: the server gains
  `DELETE /recipes/:id/versions/:versionId/cooks/:cookLogId` (own entries only),
  the client gains `cookLogs.remove`, and web Cook History shows a Delete
  control per entry with an in-page confirmation and an error alert if the
  delete fails.
- b4b590f: Meal and meal-plan recipe pickers are now a search autocomplete
  (#359), replacing the checkbox list of library options: type in the picker's
  search field and matching recipes are searched server-side and offered as
  results — select one to add it, and repeat to add more; selected recipes are
  listed separately under the search field, each with a Remove action and its
  servings stepper (meal plans: quantity steppers for meals and recipes, plus
  servings for recipes), and the steppers keep working for a selection that is
  not in the current search results. This removes the old picker's cap — it only
  ever offered the first 100 recipes in an account, so older recipes beyond that
  (for example in a large account) could not be added to a Meal or meal plan;
  now any recipe is reachable by searching for it, in the meal form and the
  meal-plan form on web and in the app (@spudly/ui 2.0.0's MealFormPage /
  MealPlanFormPage autocomplete contract). The server's recipe list ordering is
  now total: every sort branch ends with a unique version-id tie-breaker (and
  the shared-with-me newest order with the recipe id), so recipes that tie on
  the sort keys cannot be skipped or duplicated across page boundaries and
  search results have a deterministic order. If a picker search fails, the meal
  and meal-plan forms show a "Could not load recipes" error instead of reading
  as no matches.
- 2d2d424: Recipe search in the meal and meal-plan recipe pickers (and in the
  recipe list, shared-with-me list, and public discovery) now matches word by
  word: every word of the search text must appear somewhere in the recipe's
  title as a case-insensitive substring — on public discovery, in the title or
  the description — whatever order or spacing separates them, and irregular
  whitespace in the search text is collapsed before matching. Previously a
  search matched only when its words appeared as one contiguous phrase in the
  same order and spacing — in the title on the picker and list surfaces, or in
  the title or the description on public discovery — so a multi-word search
  could miss a recipe whose title held the same words separated by other words
  or punctuation, in a different order, or with different spacing — the class of
  picker miss investigated in #385. Single-word searches behave as before (any
  part of the title matches, not only a prefix), and the meal half of the
  meal-plan picker matches meal titles with the same word-by-word rule.
- Updated dependencies [912dcd2]
- Updated dependencies [1bf5611]
- Updated dependencies [f19b8b6]
- Updated dependencies [ed4ff5e]
- Updated dependencies [f36abf3]
- Updated dependencies [5061f61]
- Updated dependencies [bdb63f2]
- Updated dependencies [b9331c9]
- Updated dependencies [7debb33]
- Updated dependencies [4f3d1b4]
- Updated dependencies [b4b590f]
- Updated dependencies [2d2d424]
  - @eciperay/client@1.34.0
  - @eciperay/types@1.34.0
  - @eciperay/mcp-server@1.34.0
