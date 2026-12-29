# @eciperay/web

## 1.38.3

### Patch Changes

- Updated dependencies [7514789]
  - @eciperay/client@1.38.3
  - @eciperay/types@1.38.3

## 1.38.2

### Patch Changes

- 2273a53: Convert the recipe detail hosts to the Suspense data layer (#1229
  final tranche — the deferred Option B Suspense conversion from #984):
  RecipeDetailPage's five reads (public recipe, authenticated recipe, current
  user, versions, version detail) and RecipeDetailHost's four reads (current
  user, substitutions, cook logs, nutrition) each move into their own content
  component calling `useSuspenseQuery` under its own `Suspense` +
  `QueryErrorBoundary` pair, per section, never one page-level boundary. Gated
  queries are restructured, not swapped: each gate (public route, session,
  ownership, alternate-version view, non-empty missing-ingredient set) becomes a
  conditionally rendered child, so every suspense hook is ungated. The unified
  page's decision runs over the reads' settled values or their boundary-caught
  errors, preserving the dual public/authed auth decision (#885's 404-vs-error
  discrimination and telemetry, the #825 public-response owner upgrade, the #877
  viewer-scoped public cache key), the #879 `refetchInterval` image polling, and
  the slug-canonical redirects; the decision fetches still start in parallel via
  a cache prefetch the suspense reads consume (the SSR loader already prefetches
  the same keys). In the owner host, each section's Suspense fallback renders
  the same page with that section in its old pending state and its error
  fallback with that section in its old failed state, so interactive state above
  the boundaries never unmounts. Reads only — every mutation, the
  sharing/comments section hooks, and the shared `@eciperay/client` hooks are
  untouched, so React Native behavior is unchanged. This completes #1229's full
  scope (tranches 1–16 plus RecipeDetail).
- 2ec8fd2: Show the discovery overlay toggle actions on signed-out web browse
  tiles (#1429): `useDiscoveryCardActions` now accepts an `onSignedOutAction`
  callback — with it, the same Save / Not interested / Show less like this /
  Follow actions render in their unpressed signed-out state, no viewer lists are
  loaded, and every press calls the callback instead of firing a mutation. The
  web public Recipes host passes it, routing a guest press to `/login`
  (mirroring the recipe-detail slim-bar favorite, #881), so guests see the
  actions and sign in only at the moment they use one (#794). Signed-in behavior
  is unchanged.
- Updated dependencies [2ec8fd2]
- Updated dependencies [747505b]
  - @eciperay/client@1.38.2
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
  - @eciperay/types@1.38.1

## 1.38.0

### Patch Changes

- Updated dependencies [f7189e6]
  - @eciperay/client@1.38.0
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
- Updated dependencies [f29d966]
  - @eciperay/client@1.37.9
  - @eciperay/types@1.37.9

## 1.37.8

### Patch Changes

- 3932d90: Convert the Recipes page host's infinite queries to the Suspense data
  layer (#1229 tranche 16, the final tranche — the deferred Option B Suspense
  conversion from #984): the own, shared-with-me, and discovery infinite queries
  (signed-in) and the public infinite query (signed-out) each move into their
  own section content component calling `useSuspenseInfiniteQuery` under its own
  `Suspense` + `QueryErrorBoundary` pair, per Stephen's 2026-12-22 per-section
  decision. A section's loading fallback renders the page with that section's
  loading prop and its first-page-error fallback renders the page with that
  section's inline error prop (`ownErrorMessage` / `discoveryErrorMessage`,
  first-page vs load-more semantics unchanged), while the sibling sections keep
  rendering and paginating through their own states. Load-more failures stay
  inline: a suspense infinite query with pages loaded keeps its data and reports
  the failure on the result, so the load-more error rows and manual retries are
  unchanged. The discovery source switch (ranked feed vs public search) becomes
  conditionally rendered child sections, since a suspense query has no `enabled`
  flag. Reads only — the cook-log mutation, filter/browse-mode state, and the
  gated ingredient-names picker query stay in the host exactly as they were.
  Shared `@eciperay/client` hooks are untouched, so React Native behavior is
  unchanged.
- @eciperay/client@1.37.8
  - @eciperay/types@1.37.8

## 1.37.7

### Patch Changes

- 56c62e6: Convert the meal plan edit host's reads to `useSuspenseQuery` (#1229
  tranche 10 — the deferred Option B Suspense conversion from #984): the plan
  and meals reads move into per-variant content components — the edit variant
  renders only on the edit route, so the old `enabled: isEdit` gate on the plan
  read is restructured as a conditionally rendered child and both hooks are
  ungated, while the create variant converts only the meals read (creating a
  plan has no plan read). The section is wrapped in `Suspense` (the fallback
  renders the form in its loading state, as the old `planLoading` gate did) and
  the shared `QueryErrorBoundary`; the fallback reads the failed plan query's
  cached error so a 404 still renders the not-found view while any other failure
  renders the generic error view with a retry. The recipe search keeps its gate
  on the debounced text — it is an interactive picker fetch, not a page read —
  and the form hook and save mutation are unchanged.
- 016841b: Convert the meal edit host's meal read to `useSuspenseQuery` (#1229
  tranche 11 — the deferred Option B Suspense conversion from #984): the meal
  read moves into an edit-variant content component — the edit variant renders
  only on the edit route, so the old `enabled: isEdit` gate is restructured as a
  conditionally rendered child and the hook is ungated — while create mode has
  no page read and renders the form directly. The edit section is wrapped in
  `Suspense` (the fallback renders the form in its loading state, as the old
  `mealLoading` gate did) and the shared `QueryErrorBoundary`; the fallback
  reads the failed meal query's cached error so a 404 still renders the
  not-found view while any other failure renders the generic error view with a
  retry. The recipe search keeps its gate on the debounced text — it is an
  interactive picker fetch, not a page read — and the form state, hydration
  effect, and save mutation are unchanged.
- 3944b91: Convert the meal cooking mode host's reads to `useSuspenseQuery`
  (#1229 tranche 12 — the deferred Option B Suspense conversion from #984): the
  meal and cook-plan reads move into a content component rendered only when the
  route carries a meal id, so the old `enabled: mealId.length > 0` gates are
  restructured as a conditionally rendered child and both hooks are ungated. The
  section is wrapped in `Suspense` (fallback renders nothing, as the old loading
  gate did — the DS page carries no loading state) and the shared
  `QueryErrorBoundary`; the fallback reads the meal query's cached data and
  error so a failed load still renders the DS error view with the meal title
  when that read succeeded, and Done still routes to the meals hub when there is
  no meal to return to and to the meal detail otherwise. A failed background
  refetch does not throw (the suspense hooks throw only with no data), so the
  cooking controls stay over a complete cached meal + plan, as before. The step
  state stays in the host above the boundary, and no other host converts in this
  tranche: RecipeDetail's wrapper carries an auth-decision/public/authed dual
  fetch with polling and slug canonicalization, RecipeGuest's only query is the
  gated interactive substitutions lookup, RecipeForm's tags read is left for a
  later tranche, and AiSession is mutations-only.
- 66a737c: Convert the recipe guest host's substitutions read to
  `useSuspenseQuery` (#1229 tranche 13 — the deferred Option B Suspense
  conversion from #984): the missing-ingredient lookup moves into a
  conditionally rendered child component rendered only when an ingredient is
  marked missing and a session exists, so the old
  `enabled: missingNames.length > 0 && Boolean(session)` gate is restructured
  rather than swapped and the hook is ungated. The child renders through a
  render prop under its own `Suspense` + `QueryErrorBoundary` pair whose
  fallbacks render the same guest page — the Suspense fallback with the
  substitutions section's loading flag set (the old `isFetching` state) and the
  error fallback with an empty section (the old failed query rendered no error
  UI) — so no other section and none of the page's interactive state
  (servings/scale, the missing set, comments) unmount while the lookup is in
  flight or after it fails, and a changed missing set remounts the boundary and
  retries. The comments read does not convert in this tranche: it lives in
  `useRecipeCommentsProps`, a hook shared with native in `@eciperay/client`
  whose props also carry draft state and mutations, and the #1229 constraint
  keeps shared hooks gated unless a conversion is verified on native. No other
  host converts in this tranche.
- 961bf7e: Convert the recipe form host's tags read to `useSuspenseQuery` (#1229
  tranche 14 — the deferred Option B Suspense conversion from #984): the
  tag-options lookup moves into a `TagsContent` child component that renders
  through a render prop under its own `Suspense` + `QueryErrorBoundary` pair,
  whose fallbacks render the same form — the Suspense fallback with the tags
  section's loading flag set (the old `isLoading` state) and the error fallback
  with empty tag options (the old failed query left data empty and rendered no
  error UI) — so no other section and none of the form's interactive state
  (field state, image staging, drag-and-drop, linking) unmount while the lookup
  is in flight or after it fails. The old query was ungated, so the hook stays
  ungated; mutations and the form's interactive state do not convert — reads
  only. No other host converts in this tranche.
- 2cf21f8: Convert the admin route guard's profile read to `useSuspenseQuery`
  (#1229 tranche 15 — the deferred Option B Suspense conversion from #984): the
  `/auth/me` lookup moves into an `AdminGuardContent` child under its own
  `Suspense` + `QueryErrorBoundary` pair, whose fallbacks preserve the guard's
  existing behavior exactly — the Suspense fallback renders nothing (the old
  `isLoading` branch) and the error fallback renders the same DS
  `RouteErrorPage` profile-error surface (the old `isError` branch, which is not
  a non-admin verdict). The query was ungated, so the hook stays ungated, and
  its account-scoped key is unchanged; the non-admin redirect and the admin
  outlet render are unchanged. Reads only — no other host converts in this
  tranche. (UnifiedLanding, this tranche's first candidate, was already
  converted in tranche 5, and AiSessionHost has no query read to convert: its
  session restore is deliberately a mutation so a restored session never comes
  from the shared query cache.)
- 1815dc7: Convert the unified landing host's reads to `useSuspenseQuery` (#1229
  tranche 5 — the deferred Option B Suspense conversion from #984): the shared
  public recipe rail and, for signed-in viewers, the recently-viewed recipes and
  today's meal plan reads move into per-variant content components — the old
  `enabled: isSignedIn` gates restructured as conditionally rendered children,
  so the hooks themselves are ungated. The section is wrapped in `Suspense` (the
  fallback renders the page in its loading state, as the old loading gates did)
  and the shared `QueryErrorBoundary` (a failed fetch now shows the route error
  view with a retry instead of silently rendering empty sections). The cook-log
  form state and mutation are untouched.
- 1815dc7: Convert the meal detail host's read to `useSuspenseQuery` (#1229
  tranche 6 — the deferred Option B Suspense conversion from #984): the meal
  read moves into a content component the host renders only when the route
  carries a meal id — the old `enabled: mealId.length > 0` gate restructured as
  a conditionally rendered child, so the hook itself is ungated. The section is
  wrapped in `Suspense` (the fallback renders the page in its loading state, as
  the old `isPending` gate did) and the shared `QueryErrorBoundary`; the
  fallback reads the failed query's cached error so a 404 still renders the
  not-found view while any other failure renders the generic error view with a
  retry, and a settled response with no meal still reads as not found.
- 45516a9: Convert the meal plan detail host's read to `useSuspenseQuery` (#1229
  tranche 7 — the deferred Option B Suspense conversion from #984): the plan
  read moves into a content component the host renders only when the route
  carries a plan id — the old `enabled: planId.length > 0` gate restructured as
  a conditionally rendered child, so the hook itself is ungated. The section is
  wrapped in `Suspense` (the fallback renders the page in its loading state, as
  the old `isLoading` gate did) and the shared `QueryErrorBoundary`; the
  fallback reads the failed query's cached error so a 404 still renders the
  not-found view while any other failure renders the generic error view with a
  retry, a refetch 404 still wins over a cached plan, and a settled response
  with no plan still reads as not found.
- 9752f10: Convert the profile host's reads to `useSuspenseQuery` (#1229 tranche
  8 — the deferred Option B Suspense conversion from #984): the entitlement,
  author-display, show-less, hidden-recipes, family-sharing, and
  export-recipe-list reads each move into a per-section content component under
  its own fine-grained `Suspense` + `QueryErrorBoundary` pair — never one
  page-level boundary. Because the DS ProfilePage view is monolithic (every
  section crosses as a data prop), each section is a continuation: while its
  read is in flight the rest of the page renders with that section's loading
  prop, and when it fails the rest renders with that section's existing
  load-failed prop (the failed query's cached error read off the query cache,
  the tranche-7 precedent), preserving every section's prior loading and "Could
  not load…" contract. The entitlement's refetch error still surfaces alongside
  its cached data via a disabled observer on the same key, and the export
  picker's failed list read still settles as its empty message, as before.
- 96917bd: Convert the edit-version host's reads to `useSuspenseQuery` (#1229
  tranche 9 — the deferred Option B Suspense conversion from #984): the version
  read moves into a content component under a fine-grained `Suspense` +
  `QueryErrorBoundary` pair, with the old route-param `enabled` gate
  restructured as a conditionally rendered child (the host renders nothing when
  the route carries no recipe or version id), so a failed fetch now shows the
  section's error view with a Try again retry instead of rendering nothing
  forever. The dependent parent-version read — its id comes from the loaded
  version's `derivedFromVersionId`, so it cannot be a gated suspense query — is
  restructured as its own conditionally rendered child under its own
  `Suspense` + `QueryErrorBoundary` pair (the CookingModeHost precedent),
  rendered only when the loaded version carries a parent id; non-derived
  versions render straight from the loaded version exactly as the old disabled
  parent query left them.
- Updated dependencies [324d084]
- Updated dependencies [2eb1265]
  - @eciperay/client@1.37.7
  - @eciperay/types@1.37.7

## 1.37.6

### Patch Changes

- @eciperay/client@1.37.6
  - @eciperay/types@1.37.6

## 1.37.5

### Patch Changes

- 1bb4b87: Convert the tags and admin data-quality hosts' reads to
  `useSuspenseQuery` (#1229 tranche 1 — the deferred Option B Suspense
  conversion from #984): each host's single ungated read moves into a
  per-section content component wrapped in `Suspense` (the DS page's own loading
  state as fallback) and a new shared `QueryErrorBoundary` (a failed fetch now
  shows the route error view with a retry instead of a silent empty list). Both
  routes' SSR loaders already prefetch the same query keys, so the settled first
  paint is unchanged. Mutations, forms, and all other hosts are untouched.
- 1bb4b87: Convert the meals hub and shopping list hosts' reads to
  `useSuspenseQuery` (#1229 tranche 2 — the deferred Option B Suspense
  conversion from #984): the meals hub's two ungated list reads move into a
  per-section content component, and the shopping list's single read moves into
  its existing content component — its old `enabled: planId` gate restructured
  as a conditionally rendered child, so the hook itself is ungated. Each section
  is wrapped in `Suspense` (the DS page's own loading state as fallback) and the
  shared `QueryErrorBoundary` (a failed fetch now shows the route error view
  with a retry instead of a silent empty list). Both routes' SSR loaders already
  prefetch the same query keys, so the settled first paint is unchanged.
  Mutations, tab state, and the shopping list's checked-off persistence are
  untouched.
- 215a228: Convert the admin users and cooking mode hosts' reads to
  `useSuspenseQuery` (#1229 tranche 3 — the deferred Option B Suspense
  conversion from #984): the admin users host's two ungated reads (the current
  user and the users list) move into a per-section content component, and the
  cooking mode host's recipe read moves into a content component the host
  renders only when the route carries a recipe id — its old `enabled: recipeId`
  gate restructured as a conditionally rendered child, so the hook itself is
  ungated. The cooking host's dependent alternate-version read likewise becomes
  a conditionally rendered child under its own boundary, rendered only when a
  differing version id exists. Each section is wrapped in `Suspense` (the DS
  page's own loading state as fallback) and the shared `QueryErrorBoundary` (a
  failed fetch now shows the route error view with a retry instead of a silent
  empty list or an endless loading skeleton). The admin users route's SSR loader
  already prefetches the same query keys, so the settled first paint is
  unchanged. Mutations, the role-toggle / delete handlers, and the cooking mode
  step / cook-log state are untouched.
- 16b18a9: Convert the edit recipe and import review hosts' reads to
  `useSuspenseQuery` (#1229 tranche 4 — the deferred Option B Suspense
  conversion from #984): each host's single recipe read moves into a per-section
  content component the host renders only when the route carries a recipe id —
  the old `enabled: recipeId` gates restructured as conditionally rendered
  children, so the hooks themselves are ungated. Each section is wrapped in
  `Suspense` (rendering nothing while the read is in flight, as the old loading
  gates did) and the shared `QueryErrorBoundary` (a failed fetch now shows the
  route error view with a retry instead of rendering nothing forever). The edit
  form's submit handler, the import review's provenance selection state, and its
  confirm mutations are untouched.
- fa106ad: Recipe detail now shows each ingredient's per-serving calories and
  net carbs (#1275), computed server-side from the same per-ingredient nutrition
  values as the recipe totals. Ingredients that could not be counted are visibly
  marked "not counted in nutrition totals" instead of silently showing nothing,
  and net carbs read as unknown when an ingredient's fiber is unknown.
- 70c9323: Recipe detail now renders each ingredient's per-serving calories and
  net carbs as a muted trailing note beside the ingredient line (#1296,
  @spudly/ui 19.1.0's `trailingNote` on `RecipeDetailPageIngredient`) instead of
  appending the values to the ingredient label text. Ingredients without counted
  nutrition render no note.
- 7eb0ea4: Web routes now load at route level (#1325): every page component
  resolves through React Router's route-level `lazy()`, so the production build
  emits per-route chunks and the initial load ships the shell plus the current
  route's code instead of every route in one bundle. SSR resolves the matched
  route's chunk during the static handler's query and the client entry waits for
  the router's initial resolution before hydrating, so server-rendered pages
  hydrate with the same first render as before. The web build also treats
  @spudly/ui modules as side-effect-free for tree-shaking, since the package
  declares no sideEffects field and its root barrel re-exports every page.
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
- 79a6e64: The web PostHog adapter now loads posthog-js lazily (#1337): the SDK
  is fetched with a dynamic import at analytics consent/initialization time
  instead of being statically imported in the web entry graph, so unconsented
  users never download it. Adapter calls made while the chunk is in flight queue
  behind the load and init in call order, so consented users lose no events;
  feature-flag and session reads report unavailable until the SDK arrives,
  matching the SDK's own pre-init answers.
- 483a2b4: Profile now wires the Hidden recipes list in both hosts (#794 R1):
  the web page and the native screen load the viewer's hidden recipes, pass them
  to the design-system ProfilePage's `hiddenRecipes` prop beside Show less, and
  Unhide removes a hard hide — invalidating the hidden list, saved and feed
  queries, and discovery queries so the recipe returns to discovery.
- 5f9da71: Adopt @spudly/ui 19's photo-forward DiscoveryCard on the discovery
  surfaces (#794 tranche 4, DS #1205): bump @spudly/ui from ^18.0.0 to ^19.0.0,
  stop composing author/rating/nutrition subtitles into discovery tiles (photo
  on top, title below, nothing else as text), and rewire the per-card actions to
  the new toggle contract — every action now carries a DS icon name (save =
  bookmark, not interested = thumbsDown, show less = trash, follow = profile)
  and a pressed state derived from the viewer's saved, hidden, show-less, and
  following lists, which the DS renders as ghost icon buttons overlaid in the
  photo's bottom-right corner.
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
- 65ca539: Route-by-route SSR smoke coverage (#984, tranche R1): a new suite
  renders every route in the shared route tree through the SSR renderer —
  anonymous and signed-in variants — asserting the served document's status,
  that no route falls through to React Router's raw error screen, and that the
  page's head is present in the document; a coverage case fails if a route is
  added to the tree without a smoke case. The sweep found the pages that render
  outside the app shell served documents with no <title> at all (the SPA
  fallback's default title never made it into the SSR document): the sign-in,
  sign-up, forgot-password, reset-password, and pay pages and the route error
  page (including the 404 page) now render an authenticated head with their own
  page title, via a new optional page title on the shared authenticated head
  component. Two degradations the sweep documented but did not fix, by the
  approved plan's tranche boundaries: an anonymous request to an authenticated
  route still serves the guard's empty document rather than a handler-level
  redirect to /login (tranche R3), and the cook routes still render without a
  head (tranche R4).
- 8ad4bf2: Browse and landing SSR data (#984, tranche R2): the `/recipes` and
  `/` routes gain server loaders in the recipe loader's established pattern — a
  request-scoped API client on the trusted internal origin with the
  server-resolved session, prefetching under the exact query keys the pages
  already read. `/recipes` prefetches the public browse for anonymous viewers,
  and for signed-in viewers their own list, shared-with-me, the discovery source
  the page selects (ranked feed, or the public search when a search is active),
  and the saved/following lists behind the discovery card actions; `/`
  prefetches the shared public recipe rail for everyone and today's meal plan
  for signed-in viewers, so the served HTML is the settled page and hydration
  reuses the cache. The landing page's recently-viewed slice is not prefetched —
  it reads browser-local view history no server request carries, and keeps
  fetching on the client. No host needed a `useSuspenseQuery` conversion: the
  prefetched cache settles the hosts' loading branches before the render.
- 95fe05a: Meals, meal plans, and profile SSR data (#984, tranche R3): the
  `/meals`, `/meals/:mealId`, `/meal-plans/:planId`,
  `/meal-plans/:planId/shopping-list`, and `/profile` routes gain server loaders
  in the recipe loader's established pattern — a request-scoped API client on
  the trusted internal origin with the server-resolved session, prefetching
  under the exact query keys the pages already read (the hub's meals and
  meal-plans lists; the meal and plan details, plus the meal detail behind each
  of a plan's meal entries; the shopping list; and the profile's entitlement,
  author-display, show-less, family-sharing, nutrition-goals, access-token, and
  export-list queries), so the served HTML is the settled page and hydration
  reuses the cache. A session-less server request to any of these routes is now
  answered by the handler itself with a redirect to `/login`, instead of a
  document that client JS would navigate away from; in the browser the loaders
  are no-ops and the pages fetch as before. Meal and plan fetches that fail
  record the API's status (e.g. 404) as the response status while the page
  renders its own not-found state. The browser-local slices — the shopping
  list's checked-off state, the plan picker's gated lists, and the profile
  feedback-preference consent state — are not prefetched, as no server request
  carries them. No host needed a `useSuspenseQuery` conversion: the prefetched
  cache settles the hosts' loading branches before the render.
- 95fe05a: Interactive and admin SSR data (#984, tranche R4): the `/add/*`,
  `/import/review/:recipeId`, `/recipes/:recipeId/edit`,
  `/recipes/:recipeId/versions/:versionId/edit`, `tweak-ai`, meal and meal-plan
  edit, `/tags`, and `/admin/*` routes gain server loaders in the recipe
  loader's established pattern — a request-scoped API client on the trusted
  internal origin with the server-resolved session, prefetching only the one or
  two queries each page needs to render its initial form/state under the exact
  keys the pages already read (the recipe being edited or reviewed, the edited
  version and its parent, the meal/plan forms' records and meals list, the tags
  list, the admin guard's current user, and the admin data-quality and users
  lists), so the served HTML is the settled form and hydration reuses the cache.
  The `/add/*` forms and `tweak-ai` read no server query for their initial
  state, so their loaders run the signed-in gate only. A session-less server
  request to any of these routes is now answered by the handler itself with a
  redirect to `/login`, instead of a document that client JS would navigate away
  from; in the browser the loaders are no-ops and the pages fetch as before.
  Recipe, version, meal, and plan fetches that fail record the API's status
  (e.g. 404) as the response status while the page renders its own not-found
  state. No mutation-driven, picker/search, or drag-and-drop state is
  prefetched, as no server request carries that intent. The two cook routes
  (`/recipes/:recipeId/cook`, `/meals/:mealId/cook`) get shell + head only — the
  authenticated head they previously lacked and the same handler login redirect
  — with no data prefetch. No host needed a `useSuspenseQuery` conversion: the
  prefetched cache settles the hosts' loading branches before the render.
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

## 1.37.2

### Patch Changes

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
- 116208b: Admin user deletion host wiring (#1052, tranche 2): both hosts of the
  design-system AdminUsersPage (design-system #1177, shipped in @spudly/ui v18)
  now pass its `onDeleteUser` callback — web's AdminUsersHost and the app's
  AdminUsersScreen wire it to `eciperay.admin.deleteUser(userId)` through a
  react-query mutation in the existing toggle-mutation pattern, resolving
  `true`/`false` per the DS page's toast contract and removing the deleted user
  from the cached `queryKeys.adminUsers()` list on success. The signed-in
  admin's own row now carries `canDelete: false` alongside `isCurrentUser`, so
  no delete action renders for it (the server refuses self-delete regardless).
  The hosts call the endpoint WITHOUT `confirmRealContent`: the DS confirmation
  (type-the-email + press-and-hold) is a single generic confirmation and cannot
  express a second, inventory-informed one, so the endpoint's real-content
  semantics stand — an unflagged account holding real content answers 409,
  nothing is deleted, and the page shows its delete failure toast instead of the
  host silently retrying with confirmation.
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
- e5cb501: Web masonry discovery foundation (#794, tranche 4): the web host's
  half of the masonry contract is pinned by a new RecipesPage test — discovery
  items reach the DS page in exact ranked-feed order and load-more pages append
  in order, which is the reading order the masonry layout distributes
  round-robin — and `docs/manual-tests.md` gains the web masonry discovery cases
  (signed-in + signed-out, web-only) for the release-finalization sweep. The
  masonry rendering itself is gated on spudly/design-system#1148 (RecipesPage
  rendering its discovery items through MasonryGrid on web; @spudly/ui is
  pages-only, so the hosts cannot compose the grid themselves); the hosts adopt
  it via a version bump when it lands, per the tranche-2/#1108 and
  tranche-3/#1140 pattern.
- c59ef00: Burn down the web RecipeFormHost's `no-page-styling` violations
  (#814): the ingredient-links section, linking walk-through, tips editor, and
  pending-image / crop dialogs now render through @spudly/ui's RecipeFormPage
  data props (`ingredientLinks`, `ingredientLinking`, `tips`, `pendingImage`,
  `imageCrop` — DS #1056, the pattern the app RecipeForm adopted for #813)
  instead of host-rendered sections and dialogs with inline styles, the hidden
  file inputs use the `hidden` attribute (the #815 non-style mechanism), and the
  file's per-file overrides in `eslint.config.ts` sections 10c and 10i are
  removed. Tips reorder by drag through the DS editor (the move up / down
  buttons are retired, per the DS editor's design), and the crop dialog's move /
  resize steps go through the DS view's nudge / grow / shrink actions.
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
- bb8a07d: Enable the saved/favorite button on the recipe detail slim bar (#881,
  completing the #794 save model's last host surface): the web AppShell now
  always supplies the favorite member of the contextual header that #818 plumbed
  and shipped hidden — the button reflects the viewer's saved state from the
  discovery saved list, toggling saves/unsaves through the discovery API and
  invalidates the saved-recipes cache the browse reads, and a signed-out
  viewer's press goes to sign-in instead of saving. The button renders on mobile
  web (desktop web keeps the standard header, per DS #1069). Native has no slim
  bar or DS favorite prop yet, so the native button remains future DS work.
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
- 7a1c828: The signed-in header's profile avatar now shows the user's own
  initials instead of "PR" (#941). The web AppShell and the SSR shell pass the
  signed-in user's name as the profile nav item's `avatarName` — their display
  name from /auth/me when one is set, otherwise a name derived from their
  account email — so a user named Stephen Sorensen sees "SS", and a user with no
  display name sees email-derived initials. The Avatar's accessible name is the
  user's name; the profile link's accessible name remains "Profile".
- 36618b8: Give the top-nav Admin item its icon (#942): the web AppShell now
  passes `kind: 'admin'` on the Admin nav item, so the design system renders its
  admin glyph alongside the other nav items' glyphs for admin users (the `admin`
  nav-item type shipped in @spudly/ui 17.2.0, design-system #1110, adopted by
  the host in #1035). The SSR shell (`buildAppShellProps`) is unchanged in
  behavior: the server package pins @spudly/ui ^11, whose nav-item type has no
  `kind` field and whose icon-name union has no `admin`, so it cannot express
  the kind — its module comment now records that constraint, and the client
  takeover renders the glyph from the web shell's data.
- 5f4a263: Render the admin landing page through the design system (#943): the
  host `AdminPage` now renders @spudly/ui's `AdminPage` (design-system #1111,
  adopted via the @spudly/ui 17.2.0 bump) instead of raw host markup, so the
  Tags and Data Quality entries render as DS link cards — visibly links at rest
  — and the page carries the same AdminSectionNav tab navigation as the other
  admin pages. `buildAdminNav` gains the third entry (Admin, `/admin`), so Admin
  / Tags / Data Quality share identical tab navigation with each page's own
  section marked current. The host supplies only the section data (label,
  description, href) and the nav; the DS owns the composition.
- 8966ab7: Fix client-side PostHog log lines never reaching PostHog Logs (#944):
  the deferred web analytics adapter starts on a noop adapter until consent
  enables PostHog, and log lines emitted before enable — including the startup
  auth diagnostics from #885 (`auth.session_restore_failed`) — were silently
  dropped. The switchable adapter now buffers log lines (bounded) and replays
  them when the real PostHog adapter activates, and enabling PostHog emits one
  `client.posthog_logs_ready` line per session so the client Logs pipeline is
  continuously verifiable in PostHog Logs.
- a581c3e: Cook mode now takes over the full screen (#950): the recipe and meal
  cook routes move out of the AppShell branch and render directly under
  RootLayout (still behind AuthGuard), so cook mode shows no app-shell header,
  nav, or footer and fills the viewport. All other authenticated routes keep the
  shell.
- 5e66660: The Admin Data Quality page no longer refetches the whole queue after
  every per-row action (#960): each successful per-row mutation (generate image,
  run linking, set provenance, reword, make public) now patches the cached queue
  in place with `setQueryData` — the settled issue is removed,
  provenance/visibility and the derived action eligibility are updated, a reword
  moves the row to its new version, and a row whose issues are all settled
  leaves the queue. Failed mutations patch nothing, and the bulk Backfill all
  action keeps its single invalidate.
- df2b24d: Meal plan month view drag-and-drop (#962): month-cell entries now
  drag between days in the calendar view itself. The DS month cells in
  @spudly/ui 17.2.0 (DS #1121) render real bordered entries through the same
  drag render props the week/day views use, and the web host's single DndContext
  and shared drag-id encodings already cover the month grid — this change
  records that wiring explicitly on the meal plan detail page and adds host
  tests proving a month-view drag (onto another day, and onto another entry)
  resolves through the same moveEntry whole-plan save as a week-view drag.
  Week/day drag behavior is unchanged.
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
- 5e4cbf5: The admin landing page's five strings ("Admin", "Tags", "Manage the
  tags recipes are organized with.", "Data Quality", "Work the queue of recipes
  with missing data or warnings.") are now in the Lingui catalogs for both
  locales (#965), so loading /admin no longer logs "Uncompiled message detected"
  warnings and the strings are translatable. The same extraction pass filled the
  other ids that had never been catalogued (the Discover follow/save actions,
  recipe-form tip reordering, the saved badge, and the app header search labels
  in en-XA), and a new `check:i18n-catalogs` CI gate fails when a source Lingui
  id is missing from the catalogs its package loads.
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
- 13426b7: Migrate AddRecipeMenuPage from @spudly/ui into the host (#992, DS
  #1137 program): the page, its stories, and its voice test are copied from
  spudly/design-system `main` into the single web host module
  (`packages/web/src/pages/`, with its fixtures beside it, once), and web's
  AddPage now renders that host-local copy. Native has no per-page host module:
  AddScreen composes the DS-exported page directly (the TagsScreen pattern), so
  no `@eciperay/app` files change and no app changeset is needed. The single
  host copy delegates to the DS-exported page view — @spudly/ui exports pages
  only from its root, so the DS page's widgets (BigFooterShell, OptionCard,
  ScreenContainer, Text) are not importable by the host copy; the delegation
  stays until @spudly/ui 17.1.0 ships the widget exports (DS #1150). Behavior
  preserved.
- 215dd4e: Migrate AdminDataQualityPage from @spudly/ui into the host (#993, DS
  #1137 program): the page, its stories, and its tests are copied from
  spudly/design-system `main` into the web host package only (`src/pages/`) —
  the admin surface is web-only, so there is no native app copy. The web route
  now renders AdminDataQualityHost, which renders the host-local page copy. The
  host copy delegates to the DS-exported page view — @spudly/ui exports pages
  only from its root, so the DS page's widgets and views are not importable by
  the host copy. Behavior preserved.
- f7a1950: Migrate AiSessionPage from @spudly/ui into the host (#994, DS #1137
  program): the page's single host module now lives at
  `packages/web/src/pages/AiSessionPage.tsx`, with its stories, fixtures, and
  dedicated test beside it in the web package only, and AiSessionHost renders
  the host-local module. The host module delegates to the DS-exported page view
  — @spudly/ui exports pages only from its root, so the DS page's widgets and
  view (BigFooterShell, ChatTranscript, RecipePreviewView, SessionShell, and the
  rest) are not importable by a host copy. No app-package files change: the
  native AiSessionFlow keeps composing the DS-exported page directly. Behavior
  preserved.
- 940d2c9: Migrate AppShellPage from @spudly/ui into the host (#995, DS #1137
  program): the page's single host module now lives at
  `packages/web/src/pages/AppShellPage.tsx`, with its stories, fixtures, and
  dedicated test beside it in the web package only, and the web AppShell (plus
  the shell banner and feedback-bubble hooks) renders the host-local module. The
  host module delegates to the DS-exported page view — @spudly/ui exports pages
  only from its root, so the DS page's widgets and views (BigFooterShell,
  AppTopBar, ContextualTopBar, LazySlot, ConsentBannerView, TabBarView,
  FeedbackBubbleView, and the rest) are not importable by a host copy. No
  app-package files change: the native TabNavigator keeps using the DS-exported
  nav-item kind type, and the server and client packages keep composing the
  DS-exported page and its types directly (they cannot import from the web
  package). Behavior preserved.
- 00417d9: Migrate ConsentPreferencesPage from @spudly/ui into the host (#996,
  DS #1137 program): the page's single host module now lives at
  `packages/web/src/pages/ConsentPreferencesPage.tsx`, with its stories,
  fixtures, and dedicated test beside it in the web package only, and
  ConsentPreferencesHost (the pre-existing consent host container, moved from
  the page file) renders the host-local module; the web route now renders
  ConsentPreferencesHost. The host module delegates to the DS-exported page view
  — @spudly/ui exports pages only from its root, so the DS page's widgets
  (BigFooterShell, Button, ButtonRow, Col, ScreenContainer, SectionCard, Text,
  TextSkeleton) are not importable by a host copy. No app-package files change:
  the consent surface is web-only. Behavior preserved.
- c2c5288: Migrate CookingModePage from @spudly/ui into the host (#997, DS #1137
  program): the page's single host module now lives at
  `packages/web/src/pages/CookingModePage.tsx`, with its stories, fixtures, and
  dedicated test beside it in the web package only, and CookingModeHost (the
  former CookingModePage host, with its tests) renders the host-local module.
  The host module delegates to the DS-exported page view — @spudly/ui exports
  pages only from its root, so the DS page's widgets and views (FullScreenShell,
  SwipeShellView, RatingForm, StepOverlay, ScaledIngredientsView, and the rest)
  are not importable by a host copy. No app-package files change: the native
  CookingModeScreen keeps composing the DS-exported page directly. Behavior
  preserved.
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

## 1.36.5

### Patch Changes

- 151a0a5: Fix the recipe detail owner check comparing the recipe's owner (an
  app `users.id`) against the session's Supabase auth uid, which silently served
  every owner the non-owner guest form with no Edit action. Ownership is now
  decided against the app user id returned by GET /auth/me in the web page, the
  web detail host, and the app detail view.
- @eciperay/client@1.36.5
  - @eciperay/types@1.36.5

## 1.36.4

### Patch Changes

- 464747e: Meal plan drag and delete now offer single-step Undo (#777, tranche
  1): after a drag (or a "Move to day…" move) or a delete on the meal plan
  detail, a snackbar names the change and its Undo action restores the plan's
  exact prior entries through the whole-plan save path. A second edit replaces
  the pending undo, other edits clear it, and the snackbar dismisses itself
  after 8 seconds.
- a11aa15: Burn down the remaining four `no-page-styling` inline-style
  violations from #815, now that @spudly/ui 16.3.0 ships the surfaces they
  waited on: CookingModeParts mounts the DS SwipeShellView (#982) instead of a
  host View with a flex style, MealPlanDrag and SortableDragHandle render the DS
  DragActivatorView (#983) with drag state as semantic props instead of a
  hand-styled host button, and the web RecipesPage passes its "Recipes" heading
  through the DS page's signed-in `title` prop (#984) instead of a token-styled
  host `<h1>`. Their per-file overrides in `eslint.config.ts` section 10c are
  removed, completing the #815 burn-down.
- 3702731: Recipe detail slim bar (#818): the web app shell now supplies the DS
  contextual (slim) header on the recipe detail routes — the app routes
  `/recipes/:recipeId[/:slug]` and the public permalink `/recipe/:id/:slug` —
  with the title "Recipe", a back link to the recipes browse, and a share action
  wired to the existing share flow (an Eciperay link, minting a share token for
  non-public recipes for signed-in viewers). Which header renders is the design
  system's viewport decision (@spudly/ui 17, DS #1069): the slim bar on native
  and mobile web, the standard brand/nav/search header on desktop web; the host
  writes no viewport code. The favorite action is fully plumbed (the viewer's
  saved-recipes state from the discovery API decides it, and the toggle
  saves/unsaves through the same API) but the button itself is not shown yet —
  #881 enables it when saved recipes ship. The Android detail composition (no
  chip row above the photo, a single metadata pill, ingredients on the first
  screen) is delivered by the @spudly/ui 17 RecipeDetailPage already in the
  tree, with no host composition change.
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
- 47b6939: Add a production-like Playwright e2e tier (#839): a separate config
  and spec directory that runs the critical signed-out, read-only paths — the
  /recipes SSR full-document contract (doctype, script bootstrap, header)
  asserted on the raw response body, a public recipe page, and header search —
  against an already-deployed server with SSR on and the real API
  (E2E_PRODLIKE_BASE_URL, defaulting to the eciperay-next preview app), wired as
  its own CI workflow on master pushes, workflow_dispatch, and a weekly
  schedule. The mocked suite keeps its interaction-depth role unchanged.
- 7950000: Wire the admin section into the web app: the data-quality queue is
  now reachable at /admin/data-quality behind the admin guard, both admin pages
  carry the shared admin section navigation, and admins get an Admin link in the
  top nav leading to a new admin landing page that links to Tags and Data
  Quality.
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
- 36a45a6: Fix the recipe detail page rendering the owner the guest form with no
  Edit button (#877): the public recipe response is viewer-relative (it only
  carries `viewerIsOwner` when the request presented the viewer's token), but
  the web host cached it under a viewer-independent query key. A public fetch
  fired before the session was restored went out without a token, and that
  anonymous response stayed cached and kept serving the guest view after sign-in
  resolved. The public recipe query is now keyed by viewer, so a signed-in
  viewer always re-fetches with the token attached and the owner form renders.
  The viewer variant matrix now asserts the Edit link for every owner case, and
  a new host regression test covers the anonymous-to-owner upgrade.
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
- 94e765c: Fix the meal-plan undo snackbar's auto-dismiss timer not restarting
  when a replacement undo has an identical message (#930): both hosts now key
  the timer on a per-capture id instead of the message text, so moving the same
  entry twice gets a full 8-second window for the second undo.
- 663dee8: Extend meal-plan undo to meal-content drags (#931): dragging a recipe
  entry onto a meal, moving a member between meals, or wrapping a member onto a
  day now offers an Undo snackbar like plan-entry drags and deletes already did,
  and Undo restores the plan entries and the pre-drag contents of every meal the
  drag wrote (deleting the meal a wrap-to-day drag created). Both hosts share
  the extended undo restore path in the client core.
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

## 1.36.1

### Patch Changes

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
- abb6b52: Burn down five of the nine remaining `no-page-styling` inline-style
  violations from #815: RecipeDetailView and RecipesScreen return their DS pages
  directly (the pages' own roots are the bounded flex frames), the web hosts'
  hidden file inputs (ImportImagePage, ProfilePage) use the `hidden` attribute
  instead of `display: none`, and AuthConfirmation intercepts its placeholder
  back link with a capture-phase click listener instead of a `display: contents`
  wrapper. Their per-file overrides in `eslint.config.ts` section 10c are
  removed. The other four files (CookingModeParts, MealPlanDrag,
  SortableDragHandle, RecipesPage) keep their overrides until @spudly/ui grows
  the surfaces they need — see #815.
- 050ee76: Fix the owner of a recipe getting the guest form on the public
  permalink route (#825): the public recipe response now carries a
  viewer-relative `viewerIsOwner` flag (set only when the authenticated viewer
  owns the recipe — the payload still never names the owner), and the web recipe
  page upgrades a flagged owner to the owner form from the public data itself,
  instead of falling back to the guest form whenever the authenticated detail
  fetch settles without the recipe. Non-owners and signed-out visitors keep the
  guest form unchanged.
- a5465a1: Fill the coverage gaps that failed the 100% gates on master (#845):
  tests for the client search-help content, the server admin data-quality error
  paths, provenance's unknown-source default, and dimension-less generated
  images. The signed-out recipes page now also seeds its filters from saved
  location state (#468), mirroring the signed-in host — without that seeding
  path its filter empty-message could never render for a signed-out viewer.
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
- Updated dependencies [71bd728]
- Updated dependencies [27cd2ad]
- Updated dependencies [3a29eca]
- Updated dependencies [050ee76]
- Updated dependencies [69f71a5]
- Updated dependencies [88a66c5]
- Updated dependencies [61b3c06]
  - @eciperay/client@1.36.1
  - @eciperay/types@1.36.1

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
- e7d6339: Recipe search now speaks GitHub-style syntax: plain words match the
  title, description, or an ingredient name, and the search box accepts quoted
  phrases, field qualifiers (`title:`, `desc:`, `ingredient:`, `tag:`), negation
  (`-ingredient:peanuts`), scope qualifiers (`is:public`), and numeric
  comparisons (`calories:<600`, `rating:>=4`) — identically across your recipes,
  shared-with-me, and public discovery.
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
- 043bd3c: Wire the named-edits entry point (#610 final tranche): both
  EditVersion hosts (web page, native screen) now control the @spudly/ui 16.1
  EditVersionPage shell's edit-name field — it opens prefilled with the draft's
  existing change summary, and on save the trimmed name is threaded into
  `versionsApi.put`'s `changeSummary` (empty clears it), so the name the user
  types at the point of entry is the label the version carries in its history.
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
- afb7eaa: Recipe detail: owner warnings now render through the @spudly/ui
  RecipeDetailPage warnings data prop (DS #948) instead of a host-rendered
  banner; the duplicate host RecipeWarningsBanner components are deleted (#643).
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
- 8192961: The consent preferences page (`/privacy/consent`) now carries a
  `noindex, nofollow` robots directive from the shared page-head builder: the
  client head renders it, and the server injects the same directive into the
  served HTML for that path, so crawlers are told not to index the utility page
  even without executing JavaScript. It remains excluded from the sitemap, and
  the public pages and public recipes stay indexable.
- e86929a: Adopt the DS CookingModePage `cookLogForm` prop (#664): cooking mode
  on web and native now passes cook-log data (submit/skip/pending, title, notes
  placeholder, secondary label) to the DS page, which renders its dark
  RatingForm in place of the step view, instead of the hosts rendering their
  local CookLogForm inside a local dark shell. The local cook-log shells are
  deleted. The local CookLogForm/StarRatingInput components remain only for the
  Home surfaces, whose DS HomePage exposes no `cookLogForm` prop in @spudly/ui
  14.1.0.
- 3cc7245: Discover empty state: when the public feed is empty and no search was
  entered, Discover and the Recipes page discovery section now show an honest
  "No public recipes yet" message instead of blaming a search that doesn't
  exist; the "no match for that search" wording now appears only when a search
  was entered.
- 75212bc: The analytics consent banner and the mobile app install banner on the
  web are now rendered by the design system's AppShellPage from host data props:
  the web host no longer renders its own banner components, and only the
  consent/install state (stored preference, accept/decline, dismissal) stays in
  the host. Accepting still enables analytics and declining still turns it off,
  exactly as before, and dismissing the install prompt still stores the
  dismissal.
- 0ba7e16: Replace the web host's local FeedbackBubble component with the DS
  feedback-bubble surface: RootLayout now mounts @spudly/ui's FeedbackBubbleView
  with the existing FeedbackForm host as its panel content, keeping the host's
  gating (feedback shortcut + analytics consent) and open state. The local
  bubble/panel component and its `.feedback-panel` sizing rules in the web
  stylesheet are deleted — bubble position, panel sizing, and open/close
  behavior are unchanged, now owned by the design system.
- 0ab0b5d: Retire the hosts' local Icon components (#668): DS surfaces select
  their own icons from semantic identity (DS #880, @spudly/ui 14.1+), so the web
  and app Feather registries are deleted. The web StaleVersionHint is deleted
  with them — the DS recipe page already renders stale-version markers itself —
  and the web recipe-warnings banner now uses the same ⚠ text marker as the app
  banner, keeping its DS warning tokens. The app tab bar no longer renders
  host-picked glyphs: the tabs pass identity only (route name + label) and
  render label-only, the documented default for tabs no DS surface maps, because
  @spudly/ui exports no tab-bar surface for the react-navigation chrome.
- 6adb307: Adopt @spudly/ui 14.0.0 across the web and app hosts: the recipe
  detail nutrition section now renders the DS Nutrition Facts label from
  structured facts, cook-log forms on the recipe detail and browse pages render
  through the DS RatingForm data props, the parsed-recipe preview, profile legal
  links, sign-up legal notice, and sharing consent cross as data spans, the
  profile page takes its nutrition-goals and access-tokens sections as data
  props, and the recipe form drops its status field (the DS form no longer
  carries one; the status still saves with the recipe).
- e827c22: Adopt @spudly/ui 14.1.0 across the web and app hosts: the feedback
  form's Cancel button is now rendered by the DS FeedbackPage from the host's
  cancel handler (passed as a data prop), and the web host no longer renders its
  own Cancel button under the page. The web app shell's top-bar nav items now
  pass their DS section kind instead of an icon name (the top bar selects its
  own glyph per kind), and the feedback page copy gains its submitted-action
  label.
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
- 5c968af: Big Footer: the shared footer now carries Explore (Discover, Home)
  and Account (Sign in, Create account, Pricing) link columns alongside the
  existing Legal column on every surface that renders it.
- bb74d56: Recipe tips on the guest recipe detail (#635, final tranche): the web
  guest host (`RecipeGuestHost`) now passes the recipe's tips to @spudly/ui 15's
  guest overview `cookingTipLabels` prop (DS #939, mirroring the owner
  overview's plural prop from DS #918) — one "Tip: …" label per tip, in array
  order, omitted entirely when the version has no tips so tipless recipes render
  no tip lines. Guest viewers (signed-out visitors and signed-in non-owners) now
  see a recipe's tips on the public/guest detail, completing #635.
- d0da319: Header brand mark restored (#620): the app shell and the shared
  BigFooter now pass `mark: 'eciperay'` in their brand data, so @spudly/ui
  renders the DS-owned Eciperay graphic mark beside the wordmark in the
  signed-in header and the public footer again. The mark is decorative — the
  brand link's accessible name stays "Eciperay".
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
- 372597c: Replace the local profile sections with DS ProfilePage data props
  (#666): web and app now pass `authorDisplay`, `familySharing`, and `showLess`
  data props (DS #873, @spudly/ui 14.3.0) to the DS `ProfilePage`, which renders
  those sections itself, and the seven local files — web's
  ProfileAuthorDisplaySection / ProfileFamilySharingSection /
  ProfileShowLessSection and app's AuthorDisplayForm / FamilySharingForm /
  ShowLessForm / profileSection primitives — are deleted. Settings behavior
  (author display, family sharing grants, show-less preferences) is unchanged;
  the hosts keep the queries, form state, and mutations.
- 23c7d78: Signed-out pages now render through the DS shell chrome (#620): the
  marketing landing and the public recipe page render inside the one AppShell,
  whose @spudly/ui AppShellPage renders the DS-owned Eciperay brand mark
  (`mark: 'eciperay'`) beside the wordmark, the public nav, and a Sign in link,
  with the shared BigFooter supplied by the shell. The host-owned PublicHeader
  component is deleted — the signed-out header now carries the brand mark again,
  completing the #620 header-logo fix alongside the signed-in half.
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
- d675eb8: Fix sign-out leaving the session behind (#711): ProfilePage now signs
  out through the web auth lifecycle binding, which force-clears the persisted
  session when the Supabase logout call fails — gotrue returns that error
  without removing the stored session, so the next page load silently signed the
  user back in. The live sign-out spec now also waits for the signed-out state
  (the /login navigation and the persisted session key being gone) before
  re-navigating to an authenticated route, instead of racing the in-flight
  sign-out.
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

## 1.34.4

### Patch Changes

- 22b1b74: Recipe detail, AI session, import, and native auth copy now comes
  from the apps' Lingui catalogs: recipe-detail version, rating, cook-log,
  sharing, and comments strings, the AI generate/tweak plan, preview, and save
  strings, the import failure and image-picker labels, and the native sign-in,
  sign-up, forgot-password, and reset-password confirmation and error alerts
  render in the active locale (including the en-XA pseudo-locale), laying the
  groundwork for translated page copy.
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

- 080e51a: Consent preferences page copy now comes from the app's Lingui
  catalogs: the page's description and hint render in the active locale
  (including the en-XA pseudo-locale), laying the groundwork for translated page
  copy.
- bb690d4: Recipes list: the "Your recipes" section title, the discovery author
  byline, the load and load-more error messages, and the recipe status labels
  (Idea / Evolving / Perfected / Abandoned, shared with the recipe form) now
  flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale) instead
  of hardcoded strings, on web and native.
- dedd73a: Cooking mode: the ingredients heading (including the "scaled to"
  variant) and the cook-log notes placeholder now flow through the app's Lingui
  catalogs (en-US and en-XA pseudo-locale) instead of hardcoded strings, on web
  and native.
- bd9abde: Sign-up and reset-password confirmation copy now comes from the app's
  Lingui catalogs: the "Check your email" sign-up confirmation (title, body, and
  back-to-sign-in label) and the "Password updated" reset confirmation render in
  the active locale (including the en-XA pseudo-locale), laying the groundwork
  for translated page copy.
- 767ac80: Pay page copy now comes from the app's Lingui catalogs: the home
  link's label renders in the active locale (including the en-XA pseudo-locale),
  continuing the page-by-page migration of page-unique copy to Lingui.
- 2d0c78a: Legal documents: the Privacy Policy and Terms of Service section
  bodies — every section title, paragraph, and list item — plus the shared legal
  page frame and footer labels (Sign in, the Legal footer column, and the Do Not
  Sell or Share link) now flow through the web app's Lingui catalogs (en-US and
  en-XA pseudo-locale) instead of hardcoded strings. The legal wording itself is
  unchanged.
- 8b5ae1e: Privacy Policy page: the document title and last-updated line now
  flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale) instead
  of hardcoded strings.
- 3f6c225: Terms of Service page: the document title and last-updated line now
  flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale) instead
  of hardcoded strings.
- a9bdfa7: Forgot Password page: the confirmation state's title, body, and
  back-to-sign-in label now flow through the app's Lingui catalogs (en-US and
  en-XA pseudo-locale) instead of hardcoded strings.
- 463d9eb: Home page: the title, subtitle, Browse/Add/Shared-with-me labels,
  recently-viewed section title, and empty message — plus the native
  Shared-with-me screen title — now flow through the apps' Lingui catalogs
  (en-US and en-XA pseudo-locale) instead of hardcoded shared constants. The
  native app gains its first I18nProvider wiring for this copy.
- 14b44b2: Discover page: the title, search placeholder, empty and error
  messages, and the no-ratings label now flow through the app's Lingui catalogs
  (en-US and en-XA pseudo-locale) instead of hardcoded strings. The shared
  discovery formatting helpers accept a caller-supplied no-ratings label,
  defaulting to the existing constant for their other callers.
- 0cf9285: Marketing landing page: the hero title and subtitle, the discover /
  sign-up / mobile-app CTA labels, and the three feature titles and descriptions
  now flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale)
  instead of hardcoded strings.
- 7a9b53e: Add menu: the add-recipe menu options' labels and descriptions now
  flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale) instead
  of hardcoded strings, on web and native — each platform keeps its own wording
  where the two differed.
- be3fbe9: Meal plan editor: each selected entry now shows a per-entry Day field
  (@spudly/ui 11.2, design-system #673). Setting an entry's day and saving
  persists it, and the meal plan detail week view groups the entry under that
  day.
- 2a252b0: Adopt @spudly/ui 10.0.0 and supply the Eciperay voice at the app
  root: shared design-system screens and controls now speak in Eciperay's own
  warm, encouraging voice — plain where a label should be plain, and plain in
  errors — on both web and native. The temporary ScreenContainer patch is gone,
  replaced by the design system's durable fix.
- 526150f: Allow servings-to-cook of 0 for meal members and meal-plan recipe
  entries, so a leftover meal cooks nothing and no longer inflates the shopping
  list. Shopping-list generation skips 0-cook entries, and the editors let 0 be
  entered with servings-to-eat staying positive.
- 6059349: Meal plan entries can carry a calendar day, and the meal plan detail
  views (web and native) now render the week view: one column per day of the
  plan's range with per-day totals computed from servings eaten. Entries without
  a day group under the plan's first day; plans with no dates keep the flat
  entry list.
- d7c664f: Lingui catalogs are now imported directly as .po files and compiled
  on the fly (@lingui/vite-plugin on web, @lingui/metro-transformer on native)
  instead of committing the generated messages.ts files — no user-visible
  change; the same strings ship in both locales, and parallel catalog work no
  longer conflicts in generated files.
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
- 7bcd56d: The top bar's Meals item now navigates directly to meal plans: on web
  it lands on the Meals hub's Plans tab, and the native Meals hub opens on the
  Plans tab. The Meals tab itself is unchanged — only the landing changed, since
  meal plans are the primary surface.
- Updated dependencies [b1c387e]
- Updated dependencies [bb690d4]
- Updated dependencies [14b44b2]
- Updated dependencies [2a252b0]
- Updated dependencies [b2f49e6]
- Updated dependencies [526150f]
- Updated dependencies [6059349]
- Updated dependencies [48b855e]
  - @eciperay/client@1.34.4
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
  - @eciperay/client@1.34.3

## 1.34.2

### Patch Changes

- 717a009: Auth forms now validate the email address before submitting (#461):
  on sign-in, sign-up, and forgot-password (web and native), a malformed email
  shows "Enter a valid email address" under the email field and no auth request
  is made, instead of surfacing the generic invalid-credentials error.
  Well-formed emails behave exactly as before. The forms render through
  @spudly/ui 9.1.0, whose auth pages accept the field-level `emailError` prop
  this validation uses.
- 2e4e169: Saving a recipe without an image now generates one automatically
  (#407): on any save (create or edit, from web, app, or MCP) of a recipe that
  currently has no image, the server generates an image with the existing AI
  generation machinery and attaches it — asynchronously, so the save never waits
  on or fails because of generation, and at most once per recipe. Recipe photos
  can now be replaced but no longer deleted: the Remove image action is gone
  from the web and app recipe forms, so once a recipe has an image it keeps one.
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

## 1.34.1

### Patch Changes

- e8df363: Consent management (#408): a new privacy choices page at
  `/privacy/consent` lets any visitor accept, decline, or withdraw analytics
  consent at any time — changes take effect immediately without a reload, and
  withdrawing returns the browser to the undecided state so the consent banner
  re-presents. The "Do Not Sell or Share My Personal Information" footer link
  opens the page, and Profile preferences gain a withdraw action plus a link to
  the page.
- 43ff8bc: Recipe image upload now offers optional cropping before the image is
  saved (#406): after choosing or taking a photo, the pending recipe image can
  be cropped with a draggable/resizable crop box (defaulting to the 4:3 recipe
  display ratio), used as-is, or discarded. Confirming the crop replaces the
  pending image with the cropped result before the existing upload path runs;
  cancelling or skipping passes the original photo through unchanged. Cropping
  applies only to the pending recipe image — meal photos and photo import are
  untouched, and no upload API or schema changed.
- c589f52: Public pages adopt @spudly/ui 7.0.0, which retired the
  PublicPageFrame (#452): Discover, the marketing landing, and public recipe
  pages now render their own footer from the shared footer data (the Legal
  column still carries Privacy, Terms, and Do Not Sell or Share), and the brand
  wordmark + Sign in header the frame used to supply is rendered by the host's
  PublicHeader with the same destinations (brand → /, Sign in → /login). No
  public page content or routes changed.
- 43eae2c: Recipe edit failures are no longer silent (#418): when the API
  rejects a recipe change — for example activating a version, changing status,
  creating a version or draft, saving sharing settings, rating, or
  posting/editing/deleting a comment on a recipe that cannot be modified in its
  current status — the web app now shows the server's reason in the page's
  action feedback (or, for comments, an inline error that keeps the draft text),
  and a rejected sharing change no longer stays selected as if it had saved. The
  recipe edit form's rejected-save path is covered by regression tests.
- 20fdd94: Recipe image upload now offers **Take photo** beside the existing
  browse/choose controls (#405): in the app it opens the camera after the
  existing camera-permission flow, and on web it uses a camera-capture file
  input, so a photo can be snapped in place instead of leaving for the camera
  app first. Captured photos flow through the same upload and preview path as
  picked images.
- 6bf0518: Web recipe browsing is now one unified **Recipes** page (#409): your
  own recipes come first — including recipes shared with you, badged "Shared" —
  with the public Discover catalog below them, all under one search and filter
  bar. The signed-in header gains a recipe search that lands on the unified page
  with the search applied, the separate "Shared with me" nav item is gone (its
  route redirects to `/recipes`), and the Home "Shared with me" action lands on
  the unified page too. The signed-out Discover page is unchanged.
- @eciperay/client@1.34.1
  - @eciperay/types@1.34.1

## 1.34.0

### Patch Changes

- 6f47f34: Web and app icons now render through the design system: both hosts'
  `Icon` components map the app's icon names onto the semantic components from
  `@spudly/ui/icons` (Home, Recipes, Shared, Add, Tags, Profile, Meals, Warning,
  Feedback) instead of `react-icons` (web) and `react-native-vector-icons`
  (app). The `@eciperay/icons` package is removed; the tab-to-icon mapping stays
  app-owned and now lives in `packages/app/src/navigation/tabIcons.ts`. Same
  glyphs, sizes, colors, and accessibility labels — no visible change intended.
- 648fd00: Web AI sessions (#295): an in-progress "Generate with AI" or "Tweak
  with AI" session is no longer lost when navigating away and back. The web
  session host persists the active session's id in localStorage (per flow, and
  per recipe for tweaks), re-fetches the session from the server on return, and
  restores the prompt conversation and generated plan; stored ids are cleared
  when the session is cancelled, finalized, already finished, or no longer
  resolves.
- 94331a4: The web Add & create flows now render the design system pages
  (@spudly/ui) instead of the web app's own views — B7 cluster C4
  (design-system#130): the add-recipe menu renders AddRecipeMenuPage, the four
  import steps render ImportTextPage / ImportUrlPage / ImportImagePage /
  ImportReviewPage, and both AI routes render AiSessionPage through a web
  session host that keeps the state machine and mutations web-side. Two visible
  deltas come with the design system contracts the native app already ships:
  text import pastes into a plain text field instead of a rich-text editor, and
  image import offers the app's Take Photo / Choose from Library actions (both
  open a file picker on the web; Take Photo asks mobile browsers for the
  camera).
- 31ae6e2: The web auth pages (sign in, sign up, forgot password, reset
  password) now render the design system auth pages (@spudly/ui SignInPage,
  SignUpPage, ForgotPasswordPage, ResetPasswordPage) instead of the web app's
  own views — B7 cluster C3 of the web adoption (design-system#130). The web
  hosts keep routing, session handling, and the post-submit confirmation states;
  the sign-up page keeps the web legal-links notice in the design system page's
  legal slot. Field labels and button copy follow the design system pages ("Your
  name", "Create Account", "Send Reset Link"), matching the native app.
- 40a23a0: The web Home page now renders the design system HomePage (@spudly/ui)
  instead of the web app's own view (B7 web adoption, design-system#130). The
  recently-viewed recipe cards keep their in-page delete confirmation and error,
  and their Log cook form is now the design system CookLogForm the native app
  already uses — its notes field is labeled "Notes from this cook (optional)"
  and its save button reads "Save".
- d62f9f6: The web meals surfaces now render the design system pages
  (@spudly/ui) instead of the web app's own views (B7 web adoption,
  design-system#130): the meals hub (MealsHubPage), meal detail
  (MealDetailPage), meal and meal plan forms (MealFormPage, MealPlanFormPage),
  meal plan detail (MealPlanDetailPage), shopping list (ShoppingListPage), and
  meal cooking mode (MealCookingModePage). Navigation crosses to the pages as
  hrefs; the meal plan detail's nutrition-goal rows now carry the app's
  "(per-day avg)" / "(plan total)" label qualifiers instead of the old web-only
  caption paragraph.
- 78f5aa9: B7 orphan sweep (design-system#130): eleven web components left
  behind by the B7 cluster retirements are removed — the tab-era recipe-detail
  files (IngredientsTab, InstructionsTab, RecipeEngagementPanel,
  RecipeRatingsSection, RecipeStatusBadge, ScaleMultiplierButtons,
  ServingsStepper), the recipes-list filter components (RecipeListFiltersBar,
  RecipeListNumberFilter, RecipeListStatusIngredientFilters), and the ui TabBar
  adapter — together with their tests and their UI-parity registry entries. Each
  had zero importers left on master: their consumers retired as the recipe
  detail (C7), recipes list (C5), and public surfaces (C11) adopted the
  design-system pages. Dead code only — no behavior changes.
- c55f3d5: The web profile and feedback surfaces now render the design system
  pages (@spudly/ui ProfilePage, FeedbackPage, AccessTokensPanel,
  NutritionGoalsForm) instead of the web app's own views — B7 cluster C10 of the
  web adoption (design-system#130). The web hosts keep the session, queries,
  mutations, and the feedback shortcut's analytics-consent flow (show and
  re-present consent, eciperay#256/#299); the feedback form lives in the bubble
  overlay as the DS FeedbackPage. Subscription, transfer, and account-data
  sections remain as ProfilePage slot content rebuilt on design system widgets,
  the pay page converts to direct design system imports, and the retired web
  views (ProfileView, AccessTokensView, AccessTokensTokenRow,
  NutritionGoalsFormView) and the DestructiveButton/ScreenContainer adapters are
  removed.
- 140b4ba: The web public surfaces now render the design system's public pages
  instead of the web app's own implementations (B7 web adoption,
  design-system#130): Discover renders DiscoverPage — filters start collapsed
  behind the page's "Add a filter" chooser, more recipes load when the list is
  scrolled to the end, and a failed first load now shows an error message
  instead of spinning forever; the public recipe page renders PublicRecipePage
  as a single scroll (no tabs) with its sign-up / clone / get-the-app actions;
  the privacy policy and terms of service render LegalDocumentPage from
  structured content data inside the full public frame (footer included); and
  the signed-out landing renders LandingPage. All four surfaces share the design
  system's PublicPageFrame chrome.
- 615dd11: The web recipe detail page now renders the design system
  RecipeDetailPage (@spudly/ui) instead of the web app's own tabbed
  implementation (B7 web adoption cluster C7, design-system#130). The new web
  host (pages/RecipeDetailHost) keeps the queries, mutations, and view-model
  mapping web-side, following the native app's host: the sharing controls and
  comments sections slot into the page, the cook-log form is the design system
  RatingForm, and deletion confirmations for the recipe (#263) and for cook log
  entries (#266, wired to the page's onDeleteCookLogPress) run through the
  design system Dialog with failures surfaced in place. Retired: CookHistoryTab,
  NutritionTab, OverviewTab, OverviewActions, RecipeDetailChrome,
  RecipeDetailTabPanel, and VersionPicker; the remaining detail-family files
  (IngredientsTab, InstructionsTab, the engagement chain) stay for the public
  recipe page until cluster C11.

  Both apps bump @spudly/ui to 1.16.0, and the Perfected recipe's create-a-draft
  flow (#264) is restored in both hosts through the page's new
  onCreateDraftPress slot (design-system#357): creating a draft from a Perfected
  recipe opens the new draft in the version editor, as it did before the 1.15.0
  adoption removed the wiring for lack of a slot. The bump also gives
  TextActionCardRow's trailing action its accessible label in the cook history
  list.

- ff8c7d4: The web recipe form pages (manual entry, edit recipe, edit version)
  now render the design system RecipeFormPage and its EditRecipePage /
  ManualEntryPage / EditVersionPage shells (@spudly/ui) instead of the web app's
  own form and shell implementations (B7 web adoption cluster C8,
  design-system#130). The web host keeps the form state, tags query, image
  upload/generation, and parent-version diffing; the image field and the
  drag-to-sort ingredient/instruction lists stay web-side as the pages' slot
  implementations, as in the native app. Form copy follows the design system
  pages the app already ships.
- 31da362: The web Recipes list and Shared with me pages now render the design
  system's consolidated RecipesPage instead of the web app's own list views (B7
  web adoption, design-system#130): one design-system page serves both screens,
  with Shared with me keeping its own empty-state wording. Filters now start
  collapsed behind the page's "Add a filter" chooser; further recipes load when
  the list is scrolled to the end; a recipe's rating shows as the row's star
  control (which opens the inline cook log form) rather than as subtitle text;
  and the list no longer offers Delete — deleting a recipe is done from its
  detail page.
- 7b250cf: The web app shell and banners are rebuilt on the design system (B7
  cluster C12, design-system#130): AppShell takes its styling from @spudly/ui
  tokens, AnalyticsConsentBanner and MobileAppInstallBanner render the design
  system FixedActionBanner (the local adapter is retired), and Tailwind is
  removed from the web package — every remaining utility class across the shell,
  banners, and host slot components is replaced by design-system
  components/tokens or plain styles. No behavior changes.
- 1d9d2b7: The web component showcase is retired (B7 cluster C2,
  design-system#130): the dev-only `/dev/components` route, the showcase page
  and its picker/demo components, and the `@eciperay/client` showcase catalog
  and demo types are removed, along with the profile screen's Component Showcase
  entry point. The design system Storybooks are the component showcase now. No
  production behavior changes — the showcase route only ever existed in
  development builds.
- 8488a19: The web Tags page now renders the design system TagsPage (@spudly/ui
  1.13.0) instead of the web app's own view — the first page adoption of B7 web
  adoption (design-system#130). Tag colors are picked from the same swatch
  palette the native app offers instead of a free-form color input.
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

- 7ca2854: Cooking mode no longer loses a cook log submitted before the recipe
  loads. Opening cooking mode directly (without a version in the URL) on a slow
  connection previously rendered the step controls and the cook log form before
  the recipe arrived, and submitting in that window posted the cook log to an
  empty-version URL, silently losing it. The cooking view (web page and native
  screen) now stays on the loading gate until the recipe has loaded, so the cook
  log form can only be reached with a resolved version.
- 05b2ad4: The cook log form's secondary button is now labeled Skip on every
  surface — recipe detail and recipe list cards on web and in the app — instead
  of Cancel on those surfaces, matching the form's cooking-mode label. Skip
  dismisses the form without creating a cook log entry, as Cancel did.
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
- 7afbd70: Feedback bubble panel: lay the feedback form out as a full-height
  column so the host-rendered "Cancel" action is fully visible without
  scrolling. The design-system FeedbackPage's scroll container claims the
  panel's full height (min-height: 100%), which pushed Cancel a full
  button-height below the panel's bottom edge — it rendered partially clipped on
  tall viewports and needed a scroll to reveal. The form now reserves Cancel's
  space in the column: on tall viewports both "Submit feedback" and "Cancel" are
  fully visible when the panel opens, and on short viewports the form scrolls
  internally while Cancel stays visible and the "Feedback" heading remains in
  view.
- c233540: Feedback bubble panel: give the open panel a definite height (the
  form's natural height, capped by the viewport allowance) instead of only a
  max-height. The design-system FeedbackPage's scroll container collapsed to a
  short sliver with a clipped "Feedback" heading inside the previously
  shrink-to-fit panel; the panel now renders at full form height on tall
  viewports and still shrinks and scrolls on short ones.
- f7cfeee: Feedback bubble panel (#316): the floating feedback panel is now
  constrained to the viewport height and scrolls internally, so on short
  viewports (e.g. 320×568) or at 200% zoom every field and both actions (Cancel
  and Submit feedback) stay reachable instead of the top of the form being cut
  off.
- 8d3a8e5: Web feedback shortcut (#256): the Profile feedback preference now
  shows the current analytics consent state (Accepted / Declined / Not set) with
  an action to change it in place, instead of help text pointing at a consent
  banner the user might never see. Turning the shortcut on always re-presents
  the consent prompt — Accept keeps the shortcut on (the floating Feedback
  button appears), Decline shows an error and forces the preference back off, so
  the preference can no longer be on with no visible effect.
- 2d59292: Importing a recipe that already exists in your library (same title
  and same ingredients) now warns you before a second copy is created, on text,
  URL, and image imports in the web app and the mobile app. The warning names
  the existing recipe; choosing to import anyway creates the second copy.
- 23e2823: Meal detail page: show the "Page not found" state for a nonexistent
  or deleted meal and the generic "Something went wrong" state for other load
  failures (including a failed refetch over a cached meal), instead of hanging
  on the loading skeleton indefinitely.
- a02c2eb: Meal plans list (web): a deleted meal plan no longer lingers in the
  list until a reload — the list refetches when you navigate back to it, and
  deleting a plan from the list drops its row from the cached list immediately.
- b06b319: A meal plan detail link for a deleted or non-existent plan now shows
  a "Page not found" message instead of staying on the loading skeleton forever,
  and the meal plan create/edit form shows a loading spinner in the Meals &
  recipes list while meals and recipes load instead of briefly claiming "No
  items found."
- baf076f: The meal plan detail page now shows the saved values immediately
  after editing a plan (dates, entries, and totals) instead of showing the
  pre-edit plan until the page is reloaded.
- 6fa4b01: Recipe detail page (web): a failed nutrition estimate/refresh now
  surfaces in a modal dialog ("Could not refresh nutrition — Please try again.")
  that stays visible until dismissed, instead of an overview banner at the top
  of the page that rendered out of view from the nutrition panel at the bottom
  and cleared after 2.5 seconds.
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
- 3cbd7d3: QA polish (#278): recipe cards for 1-serving recipes now read "1
  serving" instead of "1 servings" — the card subtitle (servings, cook time,
  rating, satiety) is formatted by one shared helper in @eciperay/client for the
  web and app list cards, the app's recipes and shared-with-me hosts, and the
  cooking-mode scaled-ingredients label. A recipe whose nutrition is still being
  computed now shows "Satiety pending" on its card instead of "Satiety…", which
  read as a truncated value. The recipe detail Overview no longer repeats the
  recipe status under the title: the status pill in the detail chrome's toolbar
  is the single display, matching the design system's RecipeDetailPage, which
  takes status as a page-level prop and keeps it out of the overview.
- ea4c016: Recipe cards on Home and the recipe list now render their "Log cook"
  and "Delete" action buttons inside the card border, next to the recipe title,
  instead of floating outside the card in the right margin.
- abc8bce: Recipe deletion on web works again: the recipe list and Home card
  Delete buttons no longer gate on `window.confirm` (suppressed dialogs made
  Delete a silent no-op) — they confirm in-page with Confirm delete / Cancel, a
  failed delete now shows an error and keeps the recipe listed, and the recipe
  detail page gains the Delete control it was missing, returning to the list
  after a successful delete.
- 8cc6ca9: A recipe detail link for a deleted or non-existent recipe now shows a
  "Page not found" message instead of staying on the loading placeholder
  forever. A 404 for the recipe also wins over a cached copy, and deleting a
  recipe drops its cached detail entry so its old detail URL cannot render the
  stale recipe.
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
- f87f270: Shopping list check-off persistence (#323): on the web, checked-off
  shopping list items now persist across a page reload or navigating away and
  back (previously every reload reset all checks). The checked line keys are
  stored in localStorage keyed by user and meal plan (the app's established
  pattern for this kind of per-user UI state — there is no server-side checked
  field; the list itself is derived from the plan), checks for lines that have
  left the list are pruned when the list loads, and checked items keep their
  existing visually distinct treatment from the design-system page.
- 56b1c54: Tags can now be renamed and recolored in place on the web Tags page
  and the native Tags screen: each tag row gains an Edit action that opens an
  inline form pre-filled with the tag's current name and color, and Save applies
  the change through the tags update endpoint — no more delete-and-recreate to
  fix a tag name (#254).
- ff8c7d4: Both apps now consume @spudly/ui 1.15.0. The bump's design-system
  contract changes are adopted end to end: page navigation renders as real links
  (hrefs on web, deep links in the app) instead of press callbacks; the cook log
  renders the RatingForm; tag colors are chosen from the named color set; the
  shared-with-me list renders the shared RecipesPage. The release also carries
  the design system's accessibility fixes: form field labels are properly
  associated with their inputs on web, the star rating is operable by assistive
  tech, and page and section titles expose a single heading each.
- Updated dependencies [912dcd2]
- Updated dependencies [1bf5611]
- Updated dependencies [f19b8b6]
- Updated dependencies [ed4ff5e]
- Updated dependencies [f36abf3]
- Updated dependencies [5061f61]
- Updated dependencies [b9331c9]
- Updated dependencies [7debb33]
- Updated dependencies [4f3d1b4]
- Updated dependencies [b4b590f]
- Updated dependencies [2d2d424]
  - @eciperay/client@1.34.0
  - @eciperay/types@1.34.0
