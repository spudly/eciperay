# @eciperay/client

## 1.38.3

### Patch Changes

- 7514789: Adopt the remaining shared native nav model pieces (#1057): tab
  sections now carry an optional badge through the shell's tab-bar data (DS
  #1310, @spudly/ui 23), and the Recipes list tab root renders its header
  through the shell's root-header slot (DS #1311) — title, expanding search, and
  the discovery-deck toggle as data rendered by the DS RootHeaderBar — retiring
  the last react-navigation library header.
- @eciperay/types@1.38.3

## 1.38.2

### Patch Changes

- 2ec8fd2: Show the discovery overlay toggle actions on signed-out web browse
  tiles (#1429): `useDiscoveryCardActions` now accepts an `onSignedOutAction`
  callback — with it, the same Save / Not interested / Show less like this /
  Follow actions render in their unpressed signed-out state, no viewer lists are
  loaded, and every press calls the callback instead of firing a mutation. The
  web public Recipes host passes it, routing a guest press to `/login`
  (mirroring the recipe-detail slim-bar favorite, #881), so guests see the
  actions and sign in only at the moment they use one (#794). Signed-in behavior
  is unchanged.
- 747505b: Give the recipe detail hero ratings overlay an accessible name in its
  display-only form (#1430): on a signed-out recipe detail page the outlined
  star overlaid at the top-right of the hero photo exposed no accessible name,
  so a screen-reader user could not tell what it meant. The display form of
  RatingStars now renders as one labelled image when a label is supplied, and
  the hero overlay supplies one — "Your rating" / "Community rating" with the
  rated value for a rated recipe, and "No community ratings yet" for the
  collapsed unrated star. The press form and unlabelled displays are unchanged.
- @eciperay/types@1.38.2

## 1.38.1

### Patch Changes

- 8c320ee: Complete the FeedbackPage migration (#1000, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets and shell stay
  behind the @spudly/ui subpath exports. Behavior, props, stories, and tests are
  unchanged.
- 236c1c3: Complete the HomePage migration (#1001, DS #1137): the host module in
  @eciperay/client is now the full inlined copy of the design-system page
  instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets, views, and
  contexts stay behind the @spudly/ui subpath exports. Behavior, props, stories,
  and tests are unchanged.
- a5fedff: Complete the ImportImagePage migration (#1002, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets (Alert, Button,
  FormScreenLayout, Text, TextSkeleton) and BigFooterShell stay behind the
  @spudly/ui subpath exports — the page composes no DS views, so no dependent
  view copies with it. Behavior, props, stories, and tests are unchanged.
- 3f1e6fa: Complete the ImportReviewPage migration (#1003, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets (Alert, Button,
  ButtonRow, FormScreenLayout, PreviewCard, SelectField, Text, TextField,
  Thumbnail), RecipePreviewView, and BigFooterShell stay behind the @spudly/ui
  subpath exports — no dependent view is consumed only by this page, so no view
  copies with it. Behavior, props, stories, and tests are unchanged.
- 10fffaa: Complete the ImportTextPage migration (#1004, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets (Alert, Button,
  FormScreenLayout, Text, TextAreaField) and BigFooterShell stay behind the
  @spudly/ui subpath exports — the page composes no DS views. Behavior, props,
  stories, and tests are unchanged.
- e10112b: Migrate ImportUrlPage into @eciperay/client as a full host copy of
  the design-system page, replacing the thin delegation shell over
  @spudly/ui/pages.
- d7edae1: Complete the LandingPage migration (#1006, DS #1137): the host module
  in @eciperay/client is now the full inlined copy of the design-system page
  instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets and views stay
  behind the @spudly/ui subpath exports. Behavior, props, stories, and tests are
  unchanged.
- 28095ad: Complete the LegalDocumentPage migration (#1007, DS #1137): the host
  module in @eciperay/client is now the full copy of the design-system page
  instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets stay behind the
  @spudly/ui subpath exports. Behavior, props, stories, and tests are unchanged.
- 0b5ec2f: Complete the ManualEntryPage migration (#1008, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets and shell stay
  behind the @spudly/ui subpath exports (BigFooterShell from @spudly/ui/pages,
  ScreenContainer and Text from @spudly/ui/widgets, useVoice from
  @spudly/ui/voice) — no dependent view is consumed only by this page. Behavior,
  props, stories, and tests are unchanged.
- 6ce3a5a: Complete the MealCookingModePage migration (#1009, DS #1137): the
  host module in @eciperay/client is now the full inlined copy of the
  design-system page instead of a thin delegation wrapper over @spudly/ui/pages.
  The page code lives in the host package; only its genuinely reused widgets and
  views stay behind the @spudly/ui subpath exports. Behavior, props, stories,
  and tests are unchanged.
- c9d3447: Complete the RecipeFormPage migration (#1017, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets and views stay
  behind the @spudly/ui subpath exports. Behavior, props, stories, and tests are
  unchanged.
- 1dd5dc4: Migrate RecipesPage fully into @eciperay/client (#1018, DS #1137):
  the host module is now the full implementation copied from the design-system
  page source instead of a thin wrapper delegating to @spudly/ui, so nothing in
  eciperay imports the page from @spudly/ui anymore. Internal page scaffolding
  consumed only through this page copied into the host with it — BoundedList and
  useCatalogPagination; genuinely reused views (CatalogHeader, EmptyState,
  RecipeBrowseSwitcherView), RecipeRow, BigFooterShell, and all widgets stay
  behind the @spudly/ui subpath exports. Behavior, tests, and stories are
  preserved by the copy.
- 02356d7: Complete the EditRecipePage migration (#998, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation wrapper over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets stay behind the
  @spudly/ui subpath exports (BigFooterShell from @spudly/ui/pages;
  ScreenContainer and Text from @spudly/ui/widgets). No dependent view is
  consumed only by this page, so none copies with it. Behavior, props, stories,
  and tests are unchanged.
- 6b0eed3: Complete the EditVersionPage migration (#999, DS #1137): the host
  module in @eciperay/client is now the full inlined copy of the design-system
  page instead of a thin delegation shell over @spudly/ui/pages. The page code
  lives in the host package; only its genuinely reused widgets stay behind the
  @spudly/ui subpath exports. Behavior, props, stories, and tests are unchanged.
- @eciperay/types@1.38.1

## 1.38.0

### Patch Changes

- f7189e6: Migrate RecipeDetailPage into @eciperay/client (#1016, DS #1137): the
  host module is now the full implementation copied from the design-system page
  source instead of a thin wrapper delegating to @spudly/ui, so nothing in
  eciperay imports the page from @spudly/ui anymore. Dependent views consumed
  only by this page copied into the host with it — LogEntryCard,
  RecipeCommentsView (with CommentItem), and RecipeSharingView, plus the
  platformAccessibilityProps helper they use; genuinely reused views
  (ConfirmActionView, StatusMessage) and all widgets stay behind the @spudly/ui
  root export. Behavior, tests, and stories are preserved by the copy.
- @eciperay/types@1.38.0

## 1.37.9

### Patch Changes

- f29d966: Adopt @spudly/ui 20.0.0 per-entry subpath imports (#1350, DS #1258):
  every @spudly/ui import in app, client, and web now names the subpath that
  owns the symbol (pages, widgets, views, icons, contexts, themes, tokens,
  voice, tamagui.config), the web entry imports @spudly/ui/styles/eciperay.css
  instead of the removed root styles.css, and the Vite
  treeshake.moduleSideEffects workaround added for #1325 is removed — 20.0.0
  declares sideEffects ["**/*.css"] itself and subpath imports let the bundler
  drop unused DS modules on its own. Per-route initial JS (production build, PR
  #1332's entry + route chunk closure method, brotli at default level) drops on
  every measured route: entry closure 1,674,500 → 1,614,675 raw bytes (414,764 →
  406,255 brotli), / 1,679,447 → 1,633,869 (416,930 → 412,616), recipe page
  1,694,331 → 1,643,632 (420,910 → 416,053), /admin 1,675,639 → 1,615,782
  (415,291 → 406,768). The server package keeps its legacy @spudly/ui ^11 pin,
  untouched.
- @eciperay/types@1.37.9

## 1.37.8

### Patch Changes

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
- 2eb1265: Recipe detail ingredient nutrition notes now omit unknown values
  instead of rendering "net carbs unknown" (#1353): an ingredient whose net
  carbs cannot be computed shows only its calories, and in general only
  nutrition segments with known values are shown.
- @eciperay/types@1.37.7

## 1.37.6

### Patch Changes

- @eciperay/types@1.37.6

## 1.37.5

### Patch Changes

- 5bad73f: Admin Data Quality queue rows now load their thumbnails through the
  image resize API at the 64px row-thumbnail width instead of downloading each
  recipe's full-size image (#1270). Non-bucket and missing images behave as
  before.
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
- 70c9323: Recipe detail now renders each ingredient's per-serving calories and
  net carbs as a muted trailing note beside the ingredient line (#1296,
  @spudly/ui 19.1.0's `trailingNote` on `RecipeDetailPageIngredient`) instead of
  appending the values to the ingredient label text. Ingredients without counted
  nutrition render no note.
- 61d2dbf: Adopt @spudly/ui 19.2.0's static Tamagui configuration stylesheet
  (#1327, DS #1254): bump @spudly/ui from ^19.1.0 to ^19.2.0, import
  `@spudly/ui/styles.css` in the web entry ahead of the app's own CSS so Vite
  folds it into the content-hashed bundle stylesheet, and set the
  `TAMAGUI_DID_OUTPUT_CSS` define in both the Vite client config and the esbuild
  SSR bundle so TamaguiProvider stops inlining the configuration CSS block into
  every server-rendered document.
- 302fd49: URL import failures with no server response now show human copy
  explaining that the server couldn't be reached — it may have taken too long or
  the connection dropped — and inviting a retry, instead of the raw request path
  (#1336). Server-returned import errors still show their own message.
- 7273333: Track failed recipe imports in PostHog (#1341): the shared analytics
  catalog gains `recipe_import_failed` {source, failure_kind, attempted_url?},
  where failure_kind is classified from the API client's typed errors
  (network_error, http_error, parse_error, validation_error, unknown_error —
  never raw error strings), attempted_url carries the URL the user attempted on
  URL-import failures, and every import flow (URL, image, text, bulk, and AI
  generation finalize) fires it on failure in both the web and app hosts, at the
  same layer that fires `recipe_imported`. Duplicate-recipe warnings are not
  failures and do not fire it.
- 5f9da71: Adopt @spudly/ui 19's photo-forward DiscoveryCard on the discovery
  surfaces (#794 tranche 4, DS #1205): bump @spudly/ui from ^18.0.0 to ^19.0.0,
  stop composing author/rating/nutrition subtitles into discovery tiles (photo
  on top, title below, nothing else as text), and rewire the per-card actions to
  the new toggle contract — every action now carries a DS icon name (save =
  bookmark, not interested = thumbsDown, show less = trash, follow = profile)
  and a pressed state derived from the viewer's saved, hidden, show-less, and
  following lists, which the DS renders as ghost icon buttons overlaid in the
  photo's bottom-right corner.
- Updated dependencies [fa106ad]
- Updated dependencies [26ff4c0]
  - @eciperay/types@1.37.5

## 1.37.4

### Patch Changes

- 534d444: Migrate MealCookingModePage from @spudly/ui into @eciperay/client
  (#1009, DS #1137 page-migration program): the page's one host home is now
  packages/client, with its fixtures, stories, and test beside it, and web's
  MealCookingModePage route page and native's MealCookingModeScreen import the
  page from @eciperay/client instead of @spudly/ui. No behavior change — the
  host copy delegates to the same DS page view with the same props.
- dd13139: Migrate MealDetailPage from @spudly/ui into @eciperay/client (#1010,
  DS #1137 page-migration program): the page's one host home is now
  packages/client, carrying the full implementation copied from the DS page
  source and composed from @spudly/ui's package-root widget exports, with its
  fixtures, stories, and test beside it. Web's MealDetailPage route page and
  native's MealDetailScreen import the page from @eciperay/client instead of
  @spudly/ui, so the DS original and its export can be deleted on the DS side.
  No behavior change — the copy renders the same layout, actions, and loading
  skeleton as the DS page.
- 5320f52: Migrate MealFormPage from @spudly/ui into @eciperay/client (#1011, DS
  #1137 page-migration program): the page's one host home is now
  packages/client, carrying the full implementation copied from the DS page
  source and composed from @spudly/ui's package-root widget exports, with its
  fixtures, stories, and test beside it. Web's MealEditPage route page and
  native's MealEditScreen import the page from @eciperay/client instead of
  @spudly/ui, so the DS original and its export can be deleted on the DS side.
  No behavior change — the copy renders the same layout, actions, and loading
  skeleton as the DS page.
- a981649: Migrate MealPlanDetailPage from @spudly/ui into @eciperay/client
  (#1012, DS #1137 page-migration program): the page's one host home is now
  packages/client, carrying the full implementation copied from the DS page
  source and composed from @spudly/ui's package-root widget exports, with its
  fixtures, stories, and test beside it. Web's MealPlanDetailPage route page and
  native's MealPlanDetailScreen and MealPlanDetailView import the page from
  @eciperay/client instead of @spudly/ui, so the DS original and its export can
  be deleted on the DS side. No behavior change — the copy renders the same
  layout, actions, and loading skeleton as the DS page.
- a91532f: Migrate MealPlanFormPage from @spudly/ui into @eciperay/client
  (#1013, DS #1137 page-migration program): the page's one host home is now
  packages/client, carrying the full implementation copied from the DS page
  source and composed from @spudly/ui's package-root widget exports, with its
  fixtures, stories, and test beside it. Web's MealPlanEditPage route page and
  native's MealPlanEditScreen import the page from @eciperay/client instead of
  @spudly/ui, so the DS original and its export can be deleted on the DS side.
  No behavior change — the copy renders the same layout, actions, and loading
  skeleton as the DS page.
- 4f7e4cd: Migrate MealsHubPage from @spudly/ui into @eciperay/client (#1014, DS
  #1137 page-migration program): the page's one host home is now
  packages/client, carrying the full implementation copied from the DS page
  source and composed from @spudly/ui's package-root widget exports, with its
  fixtures, stories, and test beside it. Web's MealsHubPage route page and
  native's MealsHubScreen import the page from @eciperay/client instead of
  @spudly/ui, so the DS original and its export can be deleted on the DS side.
  No behavior change — the copy renders the same layout, actions, and loading
  skeleton as the DS page.
- ba94820: Migrate PayPage from @spudly/ui into @eciperay/client (#1015, DS
  #1137 page-migration program): the page's one host home is now
  packages/client, carrying the full implementation copied from the DS page
  source and composed from @spudly/ui's package-root widget exports, with its
  fixtures, stories, and test beside it. Web's PayPage route page imports the
  page from @eciperay/client instead of @spudly/ui, so the DS original and its
  export can be deleted on the DS side. No behavior change — the copy renders
  the same layout, actions, and loading skeleton as the DS page.
- 6821aed: Migrate RecipeDetailPage from @spudly/ui into @eciperay/client
  (#1016, DS #1137 page-migration program): the page's one host home is now
  packages/client, with its fixtures, stories, and test beside it, and web's
  RecipeDetailPage route page, RecipeDetailHost, and RecipeGuestHost and
  native's RecipeDetailScreen and RecipeDetailView import the page from
  @eciperay/client instead of @spudly/ui. No behavior change — the host copy
  delegates to the same DS page view with the same props.
- 76db681: Migrate RecipeFormPage from @spudly/ui into @eciperay/client (#1017,
  DS #1137 page-migration program): the page's one host home is now
  packages/client, with its fixtures, stories, and test beside it, and web's
  RecipeFormHost and native's RecipeForm host import the page from
  @eciperay/client instead of @spudly/ui. No behavior change — the host copy
  delegates to the same DS page view with the same props.
- 56c767a: Migrate RecipesPage from @spudly/ui into @eciperay/client (#1018, DS
  #1137 page-migration program): the page's one host home is now
  packages/client, with its fixtures, stories, and test beside it, and web's
  RecipesPage route page and native's RecipesListView import the page from
  @eciperay/client instead of @spudly/ui. No behavior change — the host copy
  delegates to the same DS page view with the same props.
- ce64282: Migrate RouteErrorPage from @spudly/ui into @eciperay/client (#1019,
  DS #1137 page-migration program): the page's full implementation is copied
  from the DS page source into packages/client, composed from @spudly/ui's
  package-root widget exports, with its fixtures, stories, and test beside it.
  Web's RouteErrorView and AdminGuard and native's RouteErrorPage stories now
  import the page from @eciperay/client, so the DS original and its export can
  be deleted on the DS side. No behavior change — the copy renders the same
  variants, voice copy, and recovery action as the DS page.
- ce64282: Migrate ShoppingListPage from @spudly/ui into @eciperay/client
  (#1020, DS #1137 page-migration program): the page's full implementation is
  copied from the DS page source into packages/client, composed from
  @spudly/ui's package-root widget exports, with its fixtures, stories, and test
  beside it. Web's ShoppingListPage route page and native's ShoppingListScreen
  now import the page from @eciperay/client, so the DS original and its export
  can be deleted on the DS side. No behavior change — the copy renders the same
  lines, loading skeleton, and empty state as the DS page.
- fcd0cba: Migrate TagsPage from @spudly/ui into @eciperay/client (#1021, DS
  #1137 page-migration program): the page's one host home is now
  packages/client, carrying the full implementation copied from the DS page
  source and composed from @spudly/ui's package-root widget exports, with its
  fixtures, stories, and test beside it. Web's TagsPage route page and native's
  TagsScreen already import the page from @eciperay/client; the client module
  now carries the implementation itself instead of delegating to the DS-exported
  view, so the DS original and its export can be deleted on the DS side
  (spudly/design-system#1164). No behavior change — the copy renders the same
  layout, actions, and loading skeleton as the DS page.
- ce64282: Migrate UnifiedLandingPage from @spudly/ui into @eciperay/client
  (#1022, DS #1137 page-migration program): the page's full implementation is
  copied from the DS page source into packages/client — the guest and signed-in
  leads, the recipe rail, and the feature showcases (with their examples
  carousel and comparison) as internal modules beside it, composed from
  @spudly/ui's package-root widget exports; the genuinely reused RecipeRow stays
  behind the @spudly/ui root export. Web's UnifiedLandingPage host now imports
  the page from @eciperay/client, so the DS original and its export can be
  deleted on the DS side. No behavior change.
- ce64282: Migrate AdminPage from @spudly/ui into @eciperay/client (#1023, DS
  #1137 page-migration program): the page's full implementation is copied from
  the DS page source into packages/client, composed from @spudly/ui's
  package-root widget exports, with its fixtures, stories, and test beside it.
  Web's AdminPage route page — the local host page that imported the view from
  @spudly/ui — now imports the page from @eciperay/client, completing the
  switch-over, so the DS original and its export can be deleted on the DS side.
  No behavior change — the copy renders the same admin nav and section link
  cards as the DS page.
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
- 663b0ae: Adopt the shared native nav model in the app (#1057, design-system
  #1178 split 2): the tab navigator now renders inside AppShellPage with the
  library tab bar hidden, passing its sections as tabBar data (id + DS-owned
  section type + label), so the design system renders the one bottom bar — its
  glyphs and theme ink included — and the per-tab `tabBarIconForKind` wiring and
  theme tint options are retired. Conditional sections (Feedback) are
  present/absent in the tab array. Stack drill surfaces (recipe / meal / plan
  detail and edit, the import funnel, shopping list, tags, admin users) take the
  DS contextual header (back + title as data) instead of per-screen library
  titles, and CookingMode / MealCookingMode (plus the discovery deck, which
  already modeled itself the same way) become the shell's immersive presentation
  — no tab selected, no tab bar, exit through the surface's own callbacks. The
  signed-out flow stays a separate tree outside the shell (RootNavigator
  unchanged). Two scope elements wait on the DS contract rather than a host
  workaround: the tab data carries no badge (the @spudly/ui 18 TabBarView tab
  shape has no badge member), and the Recipes list keeps its library header for
  now because its expanding header search and discovery-deck toggle have no
  native shell slot (AppShellPage's search renders only in the standard top bar
  the native shell does not render). @eciperay/client re-exports the shell's
  tab-bar presentation type for the app package.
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
- d27f731: Fix imported recipes being credited to their importer (#1132):
  list/feed payloads (public list, discovery feed, saved recipes) now carry the
  recipe's provenance, and every byline surface — web masonry and lists, app
  lists, the swipe deck, the landing recipe rail, the SSR browse props, and
  recipe JSON-LD — resolves the credited author through the new
  `resolveRecipeBylineAuthor`: `original` provenance credits the owner, any
  other provenance credits the recorded provenance author, and an imported
  recipe with no recorded author gets no byline at all.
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
- 85dafee: Migrate AppShellPage from @spudly/ui into @eciperay/client (#995, DS
  #1137 page-migration program): the page's full implementation is copied from
  the last published @spudly/ui 18 page source into packages/client, composed
  from @spudly/ui's package-root exports (BigFooterShell, AppTopBar,
  ContextualTopBar, Row, ScreenContainer, Button, LazySlot, StatusMessage,
  ConsentBannerView, FeedbackBubbleView, InstallBannerView, and TabBarView all
  stay behind the DS root export — each is genuinely reused by other
  pages/views, so none is copied into the host), with its fixtures, stories, and
  test beside it. The module's public API is unchanged — the AppShellPage
  component and all AppShellPage* types remain exported from @eciperay/client
  with the same shapes — so web's AppShell, the app's TabNavigator, and the
  server's SSR shell keep compiling unchanged, and eciperay can bump to
  @spudly/ui 19 (which removed the DS original) once this lands. No behavior
  change — the copy renders the same shell, including the immersive tab-bar
  presentation, as the DS page.
- Updated dependencies [8aa4308]
- Updated dependencies [5a60de2]
- Updated dependencies [3ce2802]
- Updated dependencies [4caf881]
  - @eciperay/types@1.37.4

## 1.37.2

### Patch Changes

- 74598ce: Migrate LandingPage from @spudly/ui into eciperay (#1006, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. No host route
  renders the page yet (web's `/` route renders the unified landing page since
  #832, and native never had a LandingPage consumer), so no host rewiring
  applies. The client module delegates to the DS-exported page view (the DS
  page's widgets and banner views are not package exports), so behavior is
  preserved exactly.
- f5d5c09: Migrate LegalDocumentPage from @spudly/ui into eciperay (#1007, DS
  #1137 program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  PrivacyPolicyPage and TermsOfServicePage now import the page from
  `@eciperay/client`; no host import of the page from `@spudly/ui` remains. The
  client module delegates to the DS-exported page view (the DS page's widgets
  are not package exports), so behavior is preserved exactly.
- 45e134d: Migrate ManualEntryPage from @spudly/ui into eciperay (#1008, DS
  #1137 program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  ManualEntryPage wrapper and native's ManualEntryScreen now import the page
  from `@eciperay/client`; no host import of the page from `@spudly/ui` remains.
  The client module delegates to the DS-exported page view (the DS page's
  widgets are not package exports), so behavior is preserved exactly.
- eae7ba3: Migrate TagsPage from @spudly/ui into eciperay (#1021, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's TagsPage
  host wrapper and native's TagsScreen now import the page from
  `@eciperay/client`; no host import of the page from `@spudly/ui` remains. The
  client module delegates to the DS-exported page view (the DS page's widgets
  are not package exports), so behavior is preserved exactly.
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
- a1a1ec8: Collective-mention recipe warnings are now link-aware (#1081, tranche
  1): a step whose stored ingredient links resolve the collective it names (two
  or more linked ingredients the step text does not name — the signature of a
  resolved collective) no longer warns, so running linking actually clears the
  warning it fixes. Steps whose links do not cover the collective still warn, at
  the first uncovered step.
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
- dab7405: Fix AdminDataQualityPage outcome toasts never auto-dismissing
  (#1085): the page rendered the presentational `Toast` card from state that was
  only cleared by the next operation. The page now runs the same 4000ms
  auto-dismiss timer the DS AdminUsersPage adopted in design-system#1186 — a
  visible toast clears itself after 4 seconds, and a new toast restarts the
  timer. Covered by fake-timer unit tests asserting both the success and failure
  toasts dismiss at 4000ms.
- 357b853: Fix shares into Eciperay silently landing on Home (#1097):
  ShareIntentRouter's held-share delivery gave up after 5 retries (~1.25s), so a
  share received before the Main branch mounted on a cold start was dropped with
  no trace. Delivery now retries while the share is held, and each stage
  (received, held, delivered) records shape-only analytics so a failed share can
  be traced from PostHog.
- d703947: Guard the post-import review against malformed recipe payloads
  (#1098): `recipeDetailToInput` and `recipePreviewViewData` now tolerate null
  or omitted ingredient, instruction, and tag arrays (and a null instruction
  body) instead of throwing, and `ImportReviewScreen` computes its preview
  guarded — a mapping failure is captured to analytics with its stage and recipe
  id while the review still renders, and a successful render tracks the new
  `import_review_opened` stage event so a future post-import death is bracketed
  in the event stream.
- 38686a5: Upgrade @spudly/ui to v18 (#1119): bump @spudly/ui ^17.2.0 -> ^18.0.0
  in packages/app, packages/client, and packages/web (packages/server keeps its
  deliberate ^11 pin). @spudly/ui v18 removes five pages @eciperay/client still
  delegated to (DS #1158–#1161, #1163), so AddRecipeMenuPage,
  AdminDataQualityPage, AiSessionPage, ConsentPreferencesPage, and
  CookingModePage are now fully inlined into @eciperay/client — implementations
  recovered from the DS v17.2 page sources and composed from v18's widget/view
  package-root exports (DS #1150 + the #1162/#1164 host-inlining tranche),
  including the DS pages-shared StepNavControls composition inlined into
  CookingModePage. The two voice slots v18 removes (addRecipeMenuPage,
  consentPreferencesPage) leave the host Voice object; those pages' copy is
  host-owned in their modules now, with the same strings. The new required
  candidateList voice slot (DS #1041) is added to the host voice (activateLabel
  / activateAccessibilityLabel).
- 91a0322: Native discovery swipe deck (#794, tranche 5): the native app gains a
  full-screen swipe deck over the signed-in ranked discovery feed, entered from
  a "Swipe deck" affordance in the Recipes list header. Swiping up (or Skip)
  advances past a card and posts one soft interest signal — interest when the
  dwell reached 4s or the recipe detail was opened from the card, disinterest
  when the card was passed in under 1.5s, no signal in between — while the
  explicit Save button saves the recipe (`PUT /discovery/saved/:id`) and Not
  interested hard-hides it (`PUT /discovery/hidden/:id`), both advancing with no
  soft signal; saved and hidden cards drop out of the deck's local queue and
  never re-enter it, and an exhausted deck lands on an empty state naming saving
  and following as how more recipes surface. `@eciperay/client` gains the pure
  deck logic (`deckSignalKind` / `deckSignalInput` thresholds, `appendDeckItems`
  / `removeDeckItem` queue helpers). The deck's presentation is an app host view
  composed from React Native primitives (the #888 header-search pattern): the DS
  deck page the #794 plan sequenced first has not shipped in @spudly/ui, so no
  @spudly/ui bump is taken in this tranche.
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
- Updated dependencies [a01931c]
- Updated dependencies [09c81a3]
- Updated dependencies [dd2c758]
- Updated dependencies [55756dd]
- Updated dependencies [6bf4ff2]
  - @eciperay/types@1.37.2

## 1.37.0

### Patch Changes

- 5273d3d: Migrate FeedbackPage from @spudly/ui into eciperay (#1000, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  FeedbackForm and native's FeedbackForm now import the page from
  `@eciperay/client`; no host import of the page from `@spudly/ui` remains. The
  client module delegates to the DS-exported page view (the DS page's widgets
  are not package exports), so behavior is preserved exactly.
- d92da2b: Migrate HomePage from @spudly/ui into eciperay (#1001, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Native's
  HomeScreen now imports the page from `@eciperay/client`; no host import of the
  page from `@spudly/ui` remains (web has no HomePage consumer — its `/` route
  renders the unified landing page since #832). The client module delegates to
  the DS-exported page view (the DS page's widgets are not package exports), so
  behavior is preserved exactly.
- cd39d01: Migrate ImportImagePage from @spudly/ui into eciperay (#1002, DS
  #1137 program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  ImportImagePage host wrapper and native's ImportImageScreen now import the
  page from `@eciperay/client`; no host import of the page from `@spudly/ui`
  remains. The client module delegates to the DS-exported page view (the DS
  page's widgets are not package exports), so behavior is preserved exactly.
- 178bdb6: Migrate ImportReviewPage from @spudly/ui into eciperay (#1003, DS
  #1137 program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  ImportReviewPage host wrapper and native's ImportReviewScreen now import the
  page from `@eciperay/client`; no host import of the page from `@spudly/ui`
  remains. The client module delegates to the DS-exported page view (the DS
  page's widgets and RecipePreviewView are not package exports), so behavior is
  preserved exactly.
- 7c58f68: Migrate ImportTextPage from @spudly/ui into eciperay (#1004, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  ImportTextPage host wrapper and native's ImportTextScreen now import the page
  from `@eciperay/client`; no host import of the page from `@spudly/ui` remains.
  The client module delegates to the DS-exported page view (the DS page's
  widgets are not package exports), so behavior is preserved exactly.
- c6b08f0: Migrate ImportUrlPage from @spudly/ui into eciperay (#1005, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  ImportUrlPage host wrapper and native's ImportUrlScreen now import the page
  from `@eciperay/client`; no host import of the page from `@spudly/ui` remains.
  The client module delegates to the DS-exported page view (the DS page's
  widgets are not package exports), so behavior is preserved exactly.
- e4e3542: Move the migrated AppShellPage (#995) and CookingModePage (#997) host
  copies into @eciperay/client (#1033, Stephen's corrected 2026-12-09 decision):
  page, fixtures, stories, and dedicated per-page tests, one copy each, now live
  in `packages/client/src`, exported from `@eciperay/client`'s public entry,
  instead of `packages/web/src/pages/`. Web's AppShell, useShellBannerProps,
  useFeedbackBubbleProps, and CookingModeHost and native's CookingModeScreen,
  CookingModeParts, and TabNavigator now import the pages (and their types) from
  `@eciperay/client`; no app import of a migrated page from `@spudly/ui` remains
  (the server package's SSR shell keeps importing the DS AppShellPage from
  `@spudly/ui` — it pins the ^11 line). Behavior preserved.
- 97e28d8: Move the migrated host pages into @eciperay/client (#1033, DS #1137
  program): AddRecipeMenuPage (#992), AdminDataQualityPage (#993), AiSessionPage
  (#994), and ConsentPreferencesPage (#996) — page, fixtures, stories, and
  dedicated per-page tests, one copy each — now live in `packages/client/src`,
  exported from `@eciperay/client`'s public entry, instead of
  `packages/web/src/pages/`. Web's AddPage, AdminDataQualityHost, AiSessionHost,
  and ConsentPreferencesHost and native's AddScreen and AiSessionFlow now import
  the pages from `@eciperay/client`; no app import of a migrated page from
  `@spudly/ui` remains (TagsPage was never migrated — no host copy exists — so
  TagsScreen keeps importing it from `@spudly/ui`). The web Storybook now also
  globs the client stories. Behavior preserved.
- 374cf48: Fix a data-quality false positive in recipe warnings (#1038): the
  missing-ingredient matcher no longer treats verb uses of a lexicon term as
  ingredient mentions — "cream together", "cream the butter", "flour the
  surface", "butter the pan", "sugar the rim", and coordinated forms like
  "butter and flour the pan" no longer flag cream/flour/butter/sugar as missing.
  Genuine noun mentions still warn (a step that folds in cream when cream is not
  listed still flags, including in a later step after a verb use). Regression
  tests cover the verb forms and the preserved true positives.
- 22efb46: Fix browser print on recipe details pages (#1065): the browser's own
  print (Ctrl+P / browser menu) printed the full page — app header, footer,
  hero, and screen layout — because the page had no print styling; only the
  Print button produced the clean recipe format, from a purpose-built iframe
  document. @eciperay/client now exports `buildPrintBodyHtml` (the print
  document's body markup, from the same builder the button uses) and the web
  detail hosts (owner and guest) render it in a print-only `PrintRecipeSheet`,
  portaled to `<body>` and hidden on screen; the web print CSS hides everything
  else under `@media print` and shows only the sheet with styles mirroring the
  print document, so both print paths produce the same clean recipe format. The
  Print button's output and mechanism are unchanged.
- 4ce9ed9: Fix a data-quality false positive in recipe warnings (#1067):
  multi-token lexicon terms in the missing-ingredient matcher now match only as
  a phrase — tokens adjacent, in order, with the existing singularization
  handling — instead of merely co-occurring anywhere in a step. "Sesame
  dressing" plus "chili oil" in one step no longer warns "sesame oil", and
  analogous co-occurrences (olive / oil, chili / powder) no longer warn.
  Single-token terms are unchanged, and genuine phrase mentions still warn (a
  step that says "add the sesame oil" with no sesame oil listed still flags).
  Regression tests cover the Dan Dan Edamame Salad repro, the preserved true
  positives, and plural phrase forms.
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
- 5ee1a6a: Own-library browse modes host adoption (#794, tranche 3 remainder):
  the web and native Recipes hosts now wire the DS browse-mode contract that
  spudly/design-system#1140 shipped in @spudly/ui 17.2.0 — a mode switcher (All
  / Categories / A–Z / By ingredient) above the own section, grouped own
  sections computed with the client's tranche-3 grouping helpers over own +
  shared + saved recipes, and the By-ingredient picker fed by
  `GET /recipes/ingredient-names`, whose selection applies the existing
  `ingredient` list filter. A–Z applies the server `title` sort so letter groups
  stay correct across pages; the web host persists the mode in location state
  alongside the #468 filter values (restored on Back), and the client gains the
  page-vocabulary translation helpers (`recipeBrowseModeToPageValue` /
  `recipeBrowseModeFromPageValue`) for the one spelling difference at the DS
  boundary (`a-z` vs `az`). Discovery is never grouped.
- f7f9047: The `/` surface is now ONE unified landing page (#832): HomeEntry
  picks only the auth variant and the DS UnifiedLandingPage renders both — the
  guest lead (hero + sign-in/sign-up CTAs) and the personalized signed-in lead
  (today's meal plan from `homeTodaysMealPlanQueryOptions` plus recent recipes
  with the cook-log form) — over the shared public recipe rail
  (`homeRecipeRailQueryOptions`, public-only, rating-first) and the five feature
  showcases passed as one `features` array (Tweak, import, meal planning, the
  meal cook mode unified timeline from #964, and the MCP server), whose copy
  lives in @eciperay/client's new unifiedLandingCopy. The retired HomePage and
  MarketingLandingPage hosts are deleted.
- bf1abbc: Recipe sections reach the screens (#896 tranche 3, the final
  tranche): the hosts now wire the heading-row model (tranche 1) through the DS
  section surfaces (spudly/design-system#1081, shipped in @spudly/ui v17).
  Recipe detail (app, web owner, and web guest hosts) maps instructions and
  ingredients through the new shared client mappers `toRecipeDetailInstructions`
  / `toRecipeDetailIngredients` — heading rows cross with their kind and text so
  the detail page groups steps under section headings with continuous numbering,
  renders step titles, and shows ingredient group headings unscaled and
  unmarkable. Cook mode: `buildCookingModeSteps` passes heading rows through as
  section markers (never a stoppable step, no panel), carries step titles, keeps
  heading ingredients out of per-step panels, and lands the mise en place
  gathering on the first step row; both cook-mode hosts bound navigation by
  step-row count. The recipe form (app and web hosts) renders heading rows in
  both lists, wires the DS add-heading intents and the step-title field, and
  keeps headings out of the ingredient-linking surfaces (linkable sets, per-step
  summaries, and the walk-through all see step/ingredient rows only); the form's
  first-use auto-sort now keeps canonical order when a heading row pins its
  group, mirroring the persisted-recipe sort. Flat recipes render exactly as
  before.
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
- 13e8d69: Migrate EditRecipePage from @spudly/ui into eciperay (#998, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  EditRecipePage host wrapper and native's EditRecipeScreen now import the page
  from `@eciperay/client`; no host import of the page from `@spudly/ui` remains.
  The client module delegates to the DS-exported page view (the DS page's
  widgets are not package exports), so behavior is preserved exactly.
- d2ff23e: Migrate EditVersionPage from @spudly/ui into eciperay (#999, DS #1137
  program): the page's single host copy — page, fixtures, stories, and a
  dedicated per-page test — now lives in `packages/client/src`, exported from
  `@eciperay/client`'s public entry, following the #1033 pattern. Web's
  EditVersionPage host wrapper and native's EditVersionScreen now import the
  page from `@eciperay/client`; no host import of the page from `@spudly/ui`
  remains. The client module delegates to the DS-exported page view (the DS
  page's widgets are not package exports), so behavior is preserved exactly.
- Updated dependencies [9af6046]
- Updated dependencies [91bc620]
- Updated dependencies [5d57409]
- Updated dependencies [d84a8a1]
- Updated dependencies [c6fc1f9]
  - @eciperay/types@1.37.0

## 1.36.5

### Patch Changes

- @eciperay/types@1.36.5

## 1.36.4

### Patch Changes

- 464747e: Meal plan drag and delete now offer single-step Undo (#777, tranche
  1): after a drag (or a "Move to day…" move) or a delete on the meal plan
  detail, a snackbar names the change and its Undo action restores the plan's
  exact prior entries through the whole-plan save path. A second edit replaces
  the pending undo, other edits clear it, and the snackbar dismisses itself
  after 8 seconds.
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
- 13a9b2d: Product copy no longer credits AI as the actor (#833, host side of
  the voice rule): feature names read "Tweak" and "Generate" instead of "Tweak
  with AI" / "Generate with AI", the recipe-form actions read "Generate
  description", "Generate image", and "Suggest links", and descriptions that
  said "let AI draft…" / "AI drafts a plan…" now speak in first person ("I'll
  draft…"). Landing, subscription, recipe-image voice strings, the web page meta
  descriptions, and generated version summaries ("Tweak: …", "Generated recipe:
  …") follow the same rule.
- 60c87fc: Burn down the remaining autofix-class ESLint warnings in
  @eciperay/client for #858: `formatYieldLabel` in recipeListDisplay no longer
  uses a logical-or fallback flagged by
  `@typescript-eslint/prefer-nullish-coalescing` — the trimmed yield text is
  bound once and returned when non-empty, otherwise the servings label,
  preserving the exact prior behavior for null, undefined, empty, and
  whitespace-only yield text. A re-audit on current master found the other two
  rules in this tranche (`prefer-optional-chain` and
  `non-nullable-type-assertion-style`) already at zero in packages/client, so no
  other source changes were needed. No behavior change and no exports changed.
- 9eb3cb7: Burn down the `component-declaration` ESLint warnings in
  @eciperay/client for #858: AnalyticsProvider, AnalyticsErrorBoundaryProvider,
  AuthProvider, FeedbackPreferenceContextProvider, and
  FeedbackPreferenceProvider are now declared as `FC<Props>` arrow components,
  with the two FeedbackPreferenceContext components' previously inline props
  extracted into named props types (their TSDoc is unchanged), and the test
  `Probe` component in FeedbackPreferenceContext.test is likewise typed with
  `FC<ProbeProps>`. A re-audit on current master found 6 `component-declaration`
  warnings repo-wide, all in packages/client; this brings that rule to 0 (95
  warnings repo-wide down to 89). Types only — no behavior change and no exports
  changed.
- 68e6b69: Burn down the `component-props-tsdoc` ESLint warnings in
  @eciperay/client for #858: every component prop in AnalyticsErrorBoundary,
  AnalyticsProvider, AuthProvider, and FeedbackPreferenceContext now carries a
  TSDoc description in its props type (14 warnings to 0 on a re-audit of current
  master; 325 warnings repo-wide down to 311). Comments only — no behavior
  change and no exports changed.
- b1a6141: Burn down the `max-lines-per-function` ESLint warnings tracked in
  #858: every oversized function in packages/client and the packages/app root
  transformers (jestPoTransformer.cjs, metroTransformer.cjs) is split into small
  internal helpers with no behavior change, and the temporary 'warn' hold blocks
  for this rule in eslint.config.ts are removed so the shared config's 'error'
  severity and test-file exemption now apply as designed.
- 428112d: Move eciperay to Node 26.3.0, the shared standard with the other
  repos: .nvmrc pins 26.3.0, CI and the Docker images run Node 26, and engines
  require >=26.0.0. This removes the npm EBADENGINE warning for
  pseudolocale@3.1.0, which requires Node >=24.
- 02dd754: Complete the RecipeDetailPage rework adoption (#869, DS #1067): the
  recipe detail hosts (web owner, web guest, and the app) now pass the comments
  section through the client's new `toRecipeDetailPageCommentsProps` stripper,
  which drops the composer members from the hook's view-model before the props
  reach @spudly/ui's RecipeDetailPage. The standalone comment form is gone from
  the detail page — the page spreads its comments prop straight into
  RecipeCommentsView, which renders a composer whenever `onPost` is present, so
  passing the hook's props through untouched kept the form alive. Writing a
  comment now happens only inside the log-a-cook flow, where the form's rating
  and comment (its notes field) submit together as one cook log; the comments
  section itself renders only when the recipe already has comments, and
  editing/deleting an existing comment stays. The hero star-overlay ratings and
  the servings pill + sheet selectors were already adopted with the @spudly/ui
  v17 contract (#891); this change removes the last in-flow remnant of the old
  page.
- 5eb3a40: Recipe detail now polls for the auto-generated image (#879): while a
  freshly saved recipe's imageUrl is still null and its ~2-minute generation
  window is open, the web and app detail hosts mark the view image-pending —
  RecipeDetailPage renders its skeleton hero at the host-supplied aspect ratio
  derived from the generation size (1536x1024 → 3/2, held once in
  @eciperay/client) — and refetch the detail query every 5 seconds until the
  image arrives or the window expires. Recipes that already have an image, and
  imageless recipes past the window, are never polled and render as before.
- a04530e: Harden the recipe detail page's auth fallback so a signed-in viewer
  whose authenticated fetch fails no longer silently settles on the guest form
  (#885, the undiagnosed layer of #877). AuthProvider now logs a failed session
  restore (`auth.session_restore_failed`, distinguishing a getSession error
  result from a throw — both previously read as an ordinary signed-out state),
  and the recipe page logs its own auth decision when the authenticated fetch
  fails (`recipe_detail.authed_fetch_failed`). On the recipe page, a non-404
  authenticated-fetch failure with a session present now renders a recoverable
  error state with a retry instead of the guest form, re-runs the fetch when the
  session arrives or changes, and the app route's error view gains the same
  retry; a 404 still lets the public fetch govern, as before. Also verified the
  recipeComments cache key: both comment list routes (requireAuth and
  optionalAuth) build the payload from the comment rows and the recipe's content
  revision only — viewer-relative fields are derived client-side at render — so
  the viewer-independent key is correct and unchanged, now covered by a server
  test asserting anonymous and signed-in viewers receive identical payloads.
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
- 758687c: fix(client): escape recipe content in buildPrintHtml so user text
  containing `<`, `>`, `&`, or quotes prints correctly and cannot inject markup
  into the print document (#916)
- c8768d9: Recipe list searches now order by relevance (#921): while a search is
  present, the list filter builder sends sort 'relevance' instead of the filter
  state's default 'newest', so the server's relevance ranking (#612) actually
  applies on the web and app recipe lists — an exact title match like the Ninja
  Creami recipe surfaces first instead of being buried by recency among fuzzy
  near-misses. A sort the user explicitly picked still wins, and browsing
  without a search keeps the newest-first default.
- 34ac309: Split `createAdminApi` in `packages/client/src/adminApi.ts` into two
  composed internal factories (`createAdminQueueApi` and `createAdminRecipeApi`,
  following the `createAiApi.ts` pattern) so no function exceeds the
  `max-lines-per-function` limit of 30. No behavior change: every endpoint path,
  method, and body is identical.
- Updated dependencies [ff30272]
- Updated dependencies [428112d]
- Updated dependencies [4f1d7ca]
- Updated dependencies [fea9392]
- Updated dependencies [52d62d7]
- Updated dependencies [96c32a6]
- Updated dependencies [4882102]
- Updated dependencies [b90af92]
  - @eciperay/types@1.36.4

## 1.36.1

### Patch Changes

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
- 3a29eca: Bump @spudly/ui to 16.2.0 across the app, client, and web hosts and
  burn down the ProfileScreen `no-page-styling` violation (#812): 16.2.0 adds
  the ProfilePage load-error state (DS #987), so the app ProfileScreen now
  passes only the profile load's error message and retry callback via the page's
  `errorMessage` / `onRetry` props and drops its Tamagui YStack/Text/Button
  error composition. ProfileScreen's per-file override in `eslint.config.ts`
  section 10c is removed. The DS error state renders an error Alert with a
  "Retry" action in place of the profile sections. The same bump's other 16.2.0
  breaking changes are adopted in this PR where they are not part of the #806
  single-search adoption: RecipeDetailPage's guest form no longer carries a CTA
  bar (DS #974), so the web RecipeGuestHost drops its ctas / sign-up / clone /
  get-the-app plumbing; RecipesPage's removed filter/sort props (DS #973) are no
  longer passed by the web and app hosts; and the web Vite/Vitest configs
  resolve @react-native-picker/picker (new in DS 16.2's SelectField) to its
  compiled ESM entry, since its react-native entry is Flow-typed source that
  fails every web suite with "Unexpected token 'typeof'".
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
- 88a66c5: Add the unified landing page's data layer (#832, tranche 1):
  `homeRecipeRailQueryOptions` fetches the landing recipe rail — public recipes
  only, for guests and signed-in users alike, highest-rated first with recency
  as the tiebreak (the public endpoint's `rating` sort), one rail-sized page
  (`HOME_RECIPE_RAIL_COUNT`) — and `homeTodaysMealPlanQueryOptions` (with
  `mealPlanCoversDay` / `selectMealPlanForDay`) resolves the signed-in lead's
  meal plan: the most recently updated plan covering the day, with that day's
  entries grouped by the shared #539 day semantics. The unified page composition
  itself is design-system work (tracked in spudly/design-system); this tranche
  ships only the host data the page will consume.
- 61b3c06: Bump @spudly/ui to 16.3.0 across the web, app, and client hosts
  (hotfix lane for DS #1023): 16.3.0 carries the platform-split picker fix that
  restores the React Native bundle broken by 16.2.0's compiled-entry routing (DS
  #1023, fixed by DS PR #1024), plus the AdminDataQualityPage (DS #1001), the
  shared AdminSectionNav (DS #1018), MealPlanPickerPanel (DS #986), the
  MealPlanDetailPage undo snackbar (DS #1016), the RecipesPage title prop (DS
  #984), first-person voice copy (DS #1000), and the combined guest/owner
  RecipeDetailPage (DS #1013). This bump unblocks the pending eciperay release
  (PR #808), whose head is red on the 16.2.0 picker defect, and with it the #826
  prod-verify checks.
- Updated dependencies [050ee76]
- Updated dependencies [69f71a5]
  - @eciperay/types@1.36.1

## 1.36.0

### Patch Changes

- @eciperay/types@1.36.0

## 1.35.0

### Minor Changes

- 695ba21: Family sharing, Profile UI (#617, tranche 2): the Profile page (web
  and native) gains a Family sharing section — designate another Eciperay user
  by account email, see current designations, and remove one with confirmation
  (removal ends that person's automatic access immediately). The client account
  API gains list/create/delete family-sharing calls against the tranche-1
  endpoints. Recipes shared via a family designation now carry a "Family" badge
  in Shared With Me / the unified Recipes browse instead of the generic "Shared"
  badge.
- 7ee7ff6: Net carbs (carbs − fiber) now render beside total carbs everywhere a
  recipe's carbs are shown: the recipe-detail nutrition rows, recipe card/list
  summaries, meal and meal-plan totals and per-day rows, and meal member lines
  on web and native. Net carbs is omitted where fiber is unknown — including
  meal/plan totals when any contributing recipe's fiber is unknown (aggregate
  fiber now propagates unknown instead of treating it as zero) — and plan/meal
  totals compute it from the summed carbs and fiber via the one canonical
  helper.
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

- 28cf429: Recipe provenance attribution on the recipe detail page (#609
  attribution tranche): adopt @spudly/ui 15.1.0 (DS #945) via a minimal lockfile
  delta — only the @spudly/ui version/resolved/ integrity lines change, so the
  existing Tamagui layout is preserved — and pass the new `attribution` data
  prop on both RecipeDetailPage overview surfaces (owner and guest, web and app
  hosts). The shared client mapping (`recipeAttribution`) composes the line from
  the recipe's provenance record: a URL import renders "Recipe from
  <source host>" as a link to the original URL, a cookbook-photo or other
  identified-source import renders "From <identification>" as plain text, and
  every other provenance (original, AI-generated, text/bulk, shared clone, or no
  record) passes no attribution, so those recipes render exactly as before.
- ef687d3: Recipe provenance on the import review step (#609 ImportReview
  tranche): both hosts (web and app) now pass the provenance props of
  @spudly/ui's ImportReviewPage — a shared client module
  (`importReviewProvenance`) owns the type list (cookbook / website / other) and
  maps the selection to the stored provenance record, with a cookbook identified
  by a free-text cookbook name the user types (no lookup). The selection is
  seeded from the recipe's stored provenance, validated (a type plus a validated
  value: an http(s) URL for website, non-empty free text otherwise), and saved
  through the new `recipesApi.patchProvenance` client method (PATCH
  /recipes/:id/provenance) when it differs from the stored record, before the
  accept or start-edits confirm action runs.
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

- 2474422: Add the editor ingredient-linking correction UI (#643 tranche 2c):
  the recipe editor (web and native) now shows which ingredients each
  instruction step references, warns about named ingredients no step references,
  and offers a Mealie-style per-step checklist walk-through to add or remove
  links, plus a "Suggest links with AI" action that applies the tranche 2b
  linking proposal to the form. Links persist through the normal recipe save
  path; recipe detail now round-trips ingredient IDs and instruction
  `ingredientReferences` into the form so existing links survive an edit, and
  removing an ingredient strips its links from every step.
- 00a4cf7: Cook mode per-step ingredients (#643 tranche 3): recipe cook mode
  (web and app) now passes each instruction step's own scaled-ingredients panel
  to the DS CookingModePage (v14.3.0's per-step `ingredients` on
  CookingModePageStep), derived by a new shared `buildCookingModeSteps` in
  `@eciperay/client` from the step's stored `ingredientReferences`. A step shows
  only its referenced ingredients (a divided ingredient shows its full scaled
  line in each referencing step), a step referencing nothing in a linked recipe
  hides the panel, and a partially linked recipe's unreferenced ingredients
  gather under a "Mise en place" heading on the first step. A recipe with no
  links at all keeps the previous behavior — the page-level full ingredient list
  on every step. Meal cook mode is unchanged: MealCookPlan steps carry no
  `ingredientReferences`, so there is nothing per-step to derive for meals yet.
- 0c30f0b: Tighten recipe warning kind (a) (#643 warnings tranche):
  `computeRecipeWarnings` now derives unmentioned-ingredient warnings from
  stored `ingredientReferences` only, via the new exported
  `computeUnreferencedIngredientWarnings`. A version with no references at all
  (legacy, never linked) no longer warns — matching cook mode's fallback — and a
  text mention without a stored link now warns, since the missing link is the
  gap the owner warning exists to surface. Kind (b) (instructions mentioning
  ingredients not on the list, deterministic lexicon) is unchanged.
- 5366e11: Add recipe warnings (#643 warnings tranche): a shared
  `computeRecipeWarnings` in `@eciperay/client` detects the two warning kinds
  from Stephen's 2026-11-21 amendments — an ingredient on the list that the
  instructions never mention (by stored link or by text mention), and an
  instruction mentioning a common ingredient that is not on the list (curated
  lexicon). Recipe owners see the warnings in a banner whenever they view a
  recipe (web and app detail hosts), and their recipe lists show a very small ⚠
  indicator at the end of a warned recipe's subtitle. Non-owners never see
  warnings.
- 5135388: Adopt the @spudly/ui 15 meal-plan week grid in the meal plan detail
  hosts (#646 tranche 2, DS #941): a dated plan's week now renders as the design
  system's fixed 7-column no-wrap grid on desktop and tablet widths — a day with
  more entries than the grid's per-column limit shows a "+N more" line — and as
  a single day with previous/next navigation on phone widths, where every entry
  renders. The design system page owns the grid, the truncation, and the
  breakpoint switch; the hosts supply the full per-day entry lists through the
  shared week view-model, which now documents that contract and is pinned by
  tests against host-side truncation.
- 56972a8: Adopt the @spudly/ui 16 meal-plan month view in the meal plan detail
  hosts (#646 tranche 3, DS #954): a dated plan now renders the design system's
  month grid — week rows of day cells showing entry titles truncated at the
  DS-fixed limit with a "+N more" line — as its desktop/tablet overview, with
  the month label and Previous/Next month navigation above it. The design system
  page owns the grid and the truncation; the hosts own the month model and all
  date math through the new shared month view-model (`buildMealPlanMonthView`):
  the displayed month starts at the plan's anchor month, month navigation shifts
  it through the new `onMonthChange` wiring, and selecting a day in the grid
  routes through the existing `onFocusedDayChange` into the day view. Plans with
  no day anchor keep their existing week grid / flat entry list rendering.
- 0b9bb79: Meal plan drag-and-drop core for #646 tranche 4: a new `moveEntry`
  plan edit (cross-day move and within-day reorder in one splice, saved through
  the existing whole-plan PUT with its 409 rebase), drag/drop id encoding and
  drop resolution (`mealPlanDrag.ts`), the member move-between-meals input
  builders, and the drop-on-a-day wrap builder that creates a new meal with the
  dropped recipe or ingredient as its sole member. The drag UI itself is host
  wiring that waits on the design system's drag-handle/droppable render props
  (design-system #965) — the DS owns no drag dependency, and
  `MealPlanDetailPage` does not yet expose a handle or droppable slot for its
  entry/member rows.
- 12c9deb: Meal plan drag-and-drop UI for #646 tranche 4, wiring the DS #965
  render props that @spudly/ui 16.1.0 ships: on web, a DndContext around the
  meal plan detail page binds `renderEntryDragHandle` / `renderMemberDragHandle`
  to dnd-kit draggables and `renderDayDropTarget` / `renderEntryDropTarget` to
  droppables (days, entries, and meal entries), feeding the DS `isDropTarget` /
  `isDropActive` outline state while a drag is in flight. Drag-end resolves
  through a new shared client outcome (`mealPlanDragOutcomeForDragIds`): entry
  drops are the existing `moveEntry` plan edit; a recipe entry dropped on a meal
  joins it; a member dropped on another meal moves between meals; a member
  dropped on a day wraps into a new meal there. Both hosts also gain the "Move
  to day…" picker — the non-drag alternative on web and the primary cross-day
  path on native, where long-press drag is not wired (the DS page renders its
  own lists, so react-native-draggable-flatlist has no host list to own).
- 553e65f: Fix saving a recipe version with ingredient links failing with an
  Internal Server Error (#729): the server's ingredient-reference validation
  unwrapped the database result incorrectly (`rows.map is not a function` on the
  pg QueryResult), so any save carrying `ingredientReferences` rolled back with
  a 500. The validation now reads the result's `rows` properly, and the editor's
  ingredient-link summary strings (step link summaries, unreferenced-ingredient
  warning, link dialog) are extracted into the Lingui catalogs so they render as
  text instead of literal message placeholders.
- 55433ed: Add a third recipe warning kind (#768): `collective-mention`. When an
  instruction refers to ingredients collectively ("add the spices", "the
  cheeses", "the dry ingredients") instead of naming each ingredient
  individually, `computeRecipeWarnings` now warns once per collective term at
  the first step using it. Recipe owners see the new warning line on the web and
  app detail pages alongside the existing warnings.
- fe08fa3: Fix the @eciperay/client lint debt surfaced when TypeScript linting
  was restored (#201): test mocks now return real promises instead of empty
  async functions, oversized modules are split (voice, recipe SEO/warnings,
  meal-plan helpers, sharing/comments hooks, auth session lifecycle), and
  `AuthSessionRejectedError` is now a branded `Error` created by
  `createAuthSessionRejectedError` (with `isAuthSessionRejectedError` as the
  check) instead of an exported class.
- 8192961: The consent preferences page (`/privacy/consent`) now carries a
  `noindex, nofollow` robots directive from the shared page-head builder: the
  client head renders it, and the server injects the same directive into the
  served HTML for that path, so crawlers are told not to index the utility page
  even without executing JavaScript. It remains excluded from the sitemap, and
  the public pages and public recipes stay indexable.
- 148e4c1: Adopt @spudly/ui 14.3.0 and the DS drag-handle visual (#671): the web
  recipe form's dnd-kit activator now renders the DS-rendered grip passed
  through the list views' `renderDragHandle` slot instead of its own "Drag" text
  and bordered styling, and the app deletes its dead host sortable
  ingredient/instruction lists (which rendered host grips) — their empty-row
  factories move to a standalone module the recipe form imports. Drag behavior
  is unchanged: dnd-kit on web, the DS list views' own grip on mobile.
- 6f94a5a: Adopt @spudly/ui 15.0.0 across the web and app recipe detail hosts
  (#610 tranche 3): the version picker and candidate activation contract are
  gone — every version now renders as a row in the History section through the
  page's `versionHistory` data prop (newest first, the current version marked),
  and restoring a non-current version opens the page's `restoreConfirmation`
  dialog, whose confirm runs the existing version-activation endpoint. The
  lifecycle contract drops its candidate fields, and the hosts drop their
  picker/candidate plumbing.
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
- 2219153: Bump @spudly/ui to 16.1.0 across the web, app, and client hosts (#646
  / #610): 16.1.0 adds the MealPlanDetailPage drag render props
  (renderEntryDragHandle / renderMemberDragHandle / renderDayDropTarget /
  renderEntryDropTarget, DS #965) and the EditVersionPage optional edit-name
  field (DS #964). Both surfaces are opt-in props — no host passes them yet, so
  this bump changes no rendered behavior; the #646 drag-UI wiring and the #610
  named-edits wiring land as follow-on tranches on top of it.
- 9ff732c: Adopt the DS HomePage `cookLogForm` prop (#722, @spudly/ui 14.4.0 /
  design-system#930): Home on web and native now passes cook-log data (recipeId,
  title, notes placeholder, secondary label, submit/skip/pending) to the DS
  HomePage, which renders its light RatingForm as the open row's accessory,
  instead of the hosts rendering local cook-log forms under the page. The local
  CookLogForm and StarRatingInput components (web + app), their tests, and the
  web `.cook-log-notes` CSS block are deleted. @spudly/ui bumps ^14.3.0 →
  ^14.4.0 for web, app, and client via a minimal-delta lockfile swap.
- 4c529b9: Move the profile/recipe data hooks into @eciperay/client (#676): the
  access-tokens, recipe sharing, and recipe comments props hooks and
  useDeleteRecipe now live once in the client package, taking the typed client
  as a parameter, with hosts keeping only surface-specific extras (share
  execution, confirmation dialogs, navigation) at the edges. The app's typed
  client export is renamed from `api` to `eciperay`, matching web. No behavior
  change on either platform.
- 4ee9f5e: Recipe images now load through a generic on-the-fly image resizer:
  the server serves bucket-cached resized variants at a requested width (aspect
  preserved, original format kept, immutable cache headers, original-image
  fallback on any failure), replacing a recipe image deletes its cached
  variants, and recipe cards, discovery/home thumbnails, the recipe detail hero,
  and the public recipe page request appropriately sized images instead of
  full-size originals.
- e154dc8: Fix the meal plan week view for empty plans (#646):
  `groupMealPlanEntriesByDay` now fills the plan's declared date range even when
  the plan has no entries, so a newly created empty plan renders its day
  sections — and their Add meal / Add recipe actions — instead of falling back
  to the flat entry list, which has no way to add a first entry.
- 506a166: PostHog error reports and log records from the native app now carry
  the app version and build: the app reads them from expo-application at
  analytics creation, registers them as PostHog super properties, and the shared
  analytics layer merges them explicitly into every captureException and log
  call (caller-supplied values win), so error triage can tell current-build
  errors from outdated-app noise.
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
- 8e662cd: Share the core Lingui catalog: the strings both hosts render
  identically now live once in @eciperay/client's core .po catalog, each host's
  catalog keeps only its host-specific strings, and both hosts merge core + host
  catalogs at runtime. No copy changes.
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
- c4d3376: One unified recipe page host (#649, tranche 2): the public permalink
  `/recipe/:id/:slug` and the app route `/recipes/:recipeId[/:slug]` now render
  the same host, which renders the design system's single RecipeDetailPage for
  every viewer — the owner form for the owner (edit, versions, sharing, delete,
  tweak), the guest form's signed-in variant for a signed-in non-owner
  (save-a-copy, ratings, comments where access allows), and the guest form's
  signed-out variant for a signed-out visitor (sign-in CTA, no actions). A
  private recipe the viewer cannot access, or a missing recipe, renders the DS
  page's notFound / unavailable treatment, keyed only off the fetch result. The
  retired PublicRecipePage host is deleted; canonical/SEO is unchanged (the
  canonical link and sitemap keep pointing at `/recipe/:id/:slug`, no redirects
  added). A signed-in user following a public link now stays on the recipe with
  the signed-in treatment instead of a sign-in detour. The client's
  authenticated recipe fetch gains an optional share token, so the `t` token on
  a shared link is honored on the unified page's data path as it already was on
  the public route.
- Updated dependencies [49b1687]
- Updated dependencies [caf2177]
- Updated dependencies [799cdba]
- Updated dependencies [f3ffa78]
- Updated dependencies [7ee7ff6]
- Updated dependencies [8b6dd07]
- Updated dependencies [3ac1d11]
- Updated dependencies [81d315f]
- Updated dependencies [ed6abf2]
- Updated dependencies [7075f8b]
- Updated dependencies [98e8e7c]
- Updated dependencies [aa849a6]
- Updated dependencies [caf3abb]
  - @eciperay/types@1.35.0

## 1.34.4

### Patch Changes

- b1c387e: Meal plan detail goal-progress copy now comes from the apps' Lingui
  catalogs: the below-goal / above-goal / on-track band labels, the at-least /
  up-to goal range qualifiers, the per-day-average and plan-total row
  qualifiers, and the satiety row label render in the active locale (including
  the en-XA pseudo-locale), laying the groundwork for translated page copy. This
  is batch 4 of the #465 copy migration (tranche 17); the remaining batch-4
  tranches follow in the same pull request.

  The meals cluster remainder now flows through the same catalogs (tranche 16):
  the meals hub's entry-count and recipe-count plural subtitles, the meal detail
  servings composition ("Servings to cook / Servings to eat") and condensed
  member nutrition parts, and the meal / meal-plan form load-error messages
  render in the active locale on web and native.

  The recipe form now flows through the same catalogs (tranche 12): the form
  hosts' image crop / preview errors, sign-in and AI-generation errors,
  save-guard and validation messages, the changed-from-parent labels, the image
  empty message, the pending-image and crop dialog copy, the sortable-list
  reorder labels, and the create / edit / edit-version submit labels render in
  the active locale on web and native.

  The profile page now flows through the same catalogs (tranche 18): the
  subscription plan / status / upsell / reconciling copy, the recipe transfer
  hint, picker and account-data copy, the import / export / account error
  fallbacks and import summary, the delete-account confirmation, the
  access-token created / last-used meta labels, and the native author-display
  load error render in the active locale on web and native.

  Review follow-ups in the same batch: the recipe form's changed-from-parent
  summaries are now composed from the catalogs on web and native (the client
  helper supplies the structured counts and preview), the meals hub's nutrition
  suffix uses the localized nutrition labels on both tabs, the native
  missing-image-data error resolves through the catalog, and a `null` import
  file shows the localized validation message instead of a JavaScript error.

- bb690d4: Recipes list: the "Your recipes" section title, the discovery author
  byline, the load and load-more error messages, and the recipe status labels
  (Idea / Evolving / Perfected / Abandoned, shared with the recipe form) now
  flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale) instead
  of hardcoded strings, on web and native.
- 14b44b2: Discover page: the title, search placeholder, empty and error
  messages, and the no-ratings label now flow through the app's Lingui catalogs
  (en-US and en-XA pseudo-locale) instead of hardcoded strings. The shared
  discovery formatting helpers accept a caller-supplied no-ratings label,
  defaulting to the existing constant for their other callers.
- 2a252b0: Adopt @spudly/ui 10.0.0 and supply the Eciperay voice at the app
  root: shared design-system screens and controls now speak in Eciperay's own
  warm, encouraging voice — plain where a label should be plain, and plain in
  errors — on both web and native. The temporary ScreenContainer patch is gone,
  replaced by the design system's durable fix.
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
- Updated dependencies [1ba5a4a]
- Updated dependencies [721d643]
- Updated dependencies [9a42977]
  - @eciperay/types@1.34.3

## 1.34.2

### Patch Changes

- 717a009: Auth forms now validate the email address before submitting (#461):
  on sign-in, sign-up, and forgot-password (web and native), a malformed email
  shows "Enter a valid email address" under the email field and no auth request
  is made, instead of surfacing the generic invalid-credentials error.
  Well-formed emails behave exactly as before. The forms render through
  @spudly/ui 9.1.0, whose auth pages accept the field-level `emailError` prop
  this validation uses.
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
- Updated dependencies [8f1506d]
  - @eciperay/types@1.34.2

## 1.34.1

### Patch Changes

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

- f36abf3: An invalid or expired session token now ends in the normal signed-out
  flow instead of surfacing as an unhandled error. A transient
  authentication-service outage no longer signs out a still-valid session (the
  server answers 503 for a transient token lookup failure instead of 401), and a
  session the auth server reports as gone is treated as an invalid credential.
- 5061f61: A network-level fetch failure during the authenticated session sync
  (e.g. "Failed to fetch" when the API is momentarily unreachable) is now a
  handled failure instead of an unhandled exception: createApiClient surfaces it
  as a typed network error, and the session lifecycle reports it and keeps the
  still-valid session signed in rather than rethrowing it.
- b9331c9: A Perfected recipe can now be changed again: its detail page offers a
  Create draft action (web) / the Edit draft chip (app) that clones the locked
  active version into a new draft and opens it in the version editor. Creating
  the draft reopens the recipe to Evolving so the draft can actually be edited
  and saved, instead of the detail page offering no Edit control and the edit
  form failing with "Recipe cannot be modified in its current status". Abandoned
  recipes remain locked.
- 7debb33: Meal and meal-plan recipe picker suggestions can no longer contain
  the same recipe twice (#386). The picker search assembles its suggestions from
  every matching page of server search results, and the meal-plan picker
  concatenates its meal and recipe sources; both assemblies now dedupe by recipe
  id (entry key for meal-plan entries), first occurrence wins, so each recipe
  appears at most once in the suggestion list in the meal form and the meal-plan
  form, on web and in the app.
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
- Updated dependencies [1bf5611]
- Updated dependencies [f19b8b6]
- Updated dependencies [ed4ff5e]
  - @eciperay/types@1.34.0
