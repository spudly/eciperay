# @eciperay/types

## 1.38.3

No changes in this release.

## 1.38.2

No changes in this release.

## 1.38.1

No changes in this release.

## 1.38.0

No changes in this release.

## 1.37.9

No changes in this release.

## 1.37.8

No changes in this release.

## 1.37.7

No changes in this release.

## 1.37.6

No changes in this release.

## 1.37.5

### Patch Changes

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

## 1.37.0

### Patch Changes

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

## 1.36.5

No changes in this release.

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
- 428112d: Move eciperay to Node 26.3.0, the shared standard with the other
  repos: .nvmrc pins 26.3.0, CI and the Docker images run Node 26, and engines
  require >=26.0.0. This removes the npm EBADENGINE warning for
  pseudolocale@3.1.0, which requires Node >=24.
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

## 1.36.1

### Patch Changes

- 050ee76: Fix the owner of a recipe getting the guest form on the public
  permalink route (#825): the public recipe response now carries a
  viewer-relative `viewerIsOwner` flag (set only when the authenticated viewer
  owns the recipe — the payload still never names the owner), and the web recipe
  page upgrades a flagged owner to the owner form from the public data itself,
  instead of falling back to the guest form whenever the authenticated detail
  fetch settles without the recipe. Non-owners and signed-out visitors keep the
  guest form unchanged.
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

## 1.36.0

No changes in this release.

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
- 98e8e7c: Share @eciperay/types with mcp-server (#682): `RecipeUpdatePatch` now
  lives in `@eciperay/types` (composed from the shared
  `IngredientInput`/`InstructionInput`), and mcp-server depends on
  `@eciperay/types` and imports the shared types instead of re-declaring them
  locally. The payload/diff logic stays in mcp-server; no behavior changes.

## 1.34.4

No changes in this release.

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

## 1.34.2

### Patch Changes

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

## 1.34.1

No changes in this release.

## 1.34.0

### Patch Changes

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
