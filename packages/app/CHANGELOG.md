# @eciperay/app

## 1.38.3

### Patch Changes

- 7514789: Adopt the remaining shared native nav model pieces (#1057): tab
  sections now carry an optional badge through the shell's tab-bar data (DS
  #1310, @spudly/ui 23), and the Recipes list tab root renders its header
  through the shell's root-header slot (DS #1311) — title, expanding search, and
  the discovery-deck toggle as data rendered by the DS RootHeaderBar — retiring
  the last react-navigation library header.
- Updated dependencies [7514789]
  - @eciperay/client@1.38.3
  - @eciperay/types@1.38.3

## 1.38.2

### Patch Changes

- 5eed147: Enable the saved/favorite button on the native recipe detail slim bar
  (#881): the native shell now derives which recipe a RecipeDetail drill is
  showing from its route params, and TabNavigator supplies the contextual
  header's favorite action for that recipe — its state comes from the viewer's
  saved list (#794) and pressing it saves or unsaves through the discovery API,
  invalidating the saved-recipes cache. A signed-out viewer's press goes to the
  sign-in stack instead of saving. The web side of #881 already shipped in #989;
  this completes the native side.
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

- @eciperay/client@1.37.8
  - @eciperay/types@1.37.8

## 1.37.7

### Patch Changes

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
- e69d665: Fix warm-start shares opening Home instead of the matching import
  screen (#1097): MainActivity is singleTask, so a share into an already-running
  app arrives via onNewIntent without recreating the activity — and
  expo-share-intent only stores the launch intent in its onCreate lifecycle
  listener, so the warm intent was never stored in the singleton its
  getShareIntent reads and the share was silently dropped. MainActivity now
  mirrors that store in onNewIntent, so a warm share is picked up by the same JS
  refresh path (AppState-active getShareIntent) that delivers cold-start shares.
  Because the module can also report the same warm share through its own
  OnNewIntent handler, ShareIntentRouter now treats an identical payload
  delivered again inside a short window as the same share, so one warm share is
  never routed or recorded twice.
- 4512f9e: Fix the fatal Android crash after AI recipe generation (and after
  imports) (#1152): the app died with
  `IllegalViewOperationException: Can't find ViewManager 'RNCAndroidDropdownPicker'`
  when the ImportReview screen — the screen both flows land on — rendered the
  design-system SelectField's native Picker. `@react-native-picker/picker` was
  only a transitive dependency of `@spudly/ui`, and React Native autolinking
  registers native modules only for the host app's direct dependencies, so the
  ViewManager was never linked into the build. The app now declares
  `@react-native-picker/picker` as a direct dependency (verified:
  `react-native config` now lists it with its Android source dir and iOS
  podspec), with a manifest regression test guarding the declaration.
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
- ab4f3ab: Fix the Android release build broken by @posthog/react-native-plugin
  v3 (#1071): the plugin adds its architecture-specific Kotlin sources
  (src/newarch, containing the PosthogReactNativePluginSpec typealias its module
  extends) only via java.srcDirs, which AGP 9's built-in Kotlin source set does
  not inherit, so the spec was never compiled and
  :posthog_react-native-plugin:compileReleaseKotlin failed with "Unresolved
  reference 'PosthogReactNativePluginSpec'". The app root build.gradle already
  mirrors Java source directories into the Kotlin source set for
  react-native-localize, which has the same pattern; the posthog plugin
  subproject is now covered by the same mirror.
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
- a83104e: Fix the Android Recipes header search flashing open and instantly
  closing (#949): expanding the field swaps the native-stack header's title
  slot, and the header remount made the auto-focused field report a blur in the
  same beat as the expansion, which the empty-term blur rule collapsed
  immediately — so tapping "Search" never opened search. The field now collapses
  only on a genuine blur: one that arrives after the field has actually held
  focus and outside the expansion grace window. A user who focuses the field and
  moves focus away with an empty term still collapses it, and typing still
  filters through the existing search state.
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
- 945b783: Meal plan detail: the entry and move picker panels and the "Move to
  day…" trigger now render inside @spudly/ui's MealPlanDetailPage from
  host-supplied picker view-models (design-system #1062), instead of
  host-composed Tamagui panels (#811). The hosts keep the picker state, search,
  and callbacks only — no page-level styling remains in the meal-plan picker
  files, and their no-page-styling / no-direct-stacks / no-margin-spacing ESLint
  overrides are removed.
- 0e253d0: Burn down the app RecipeForm's `no-page-styling` violations (#813):
  the tips editor, ingredient-links section, linking walk-through, and
  pending-image / crop dialogs now render through @spudly/ui's RecipeFormPage
  data props (`tips`, `ingredientLinks`, `ingredientLinking`, `pendingImage`,
  `imageCrop` — DS #1056) instead of the host's Tamagui composition and inline
  styles, and the file's per-file overrides in `eslint.config.ts` sections 10c
  and 10e are removed.
- a11aa15: Burn down the remaining four `no-page-styling` inline-style
  violations from #815, now that @spudly/ui 16.3.0 ships the surfaces they
  waited on: CookingModeParts mounts the DS SwipeShellView (#982) instead of a
  host View with a flex style, MealPlanDrag and SortableDragHandle render the DS
  DragActivatorView (#983) with drag state as semantic props instead of a
  hand-styled host button, and the web RecipesPage passes its "Recipes" heading
  through the DS page's signed-in `title` prop (#984) instead of a token-styled
  host `<h1>`. Their per-file overrides in `eslint.config.ts` section 10c are
  removed, completing the #815 burn-down.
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
- 93b05d5: Android: the bottom tab bar now renders the same icons as web for
  Home / Recipes / Meals / Add / Profile (and Feedback when shown) instead of
  placeholder boxes (#887). The host passes only each tab's semantic kind — the
  same kind the web shell passes for its nav items — and @spudly/ui's
  NavIconView (design-system #1093) chooses and renders the glyph. Previously
  the tab navigator supplied no icon renderer, so react-navigation fell back to
  its MissingIcon placeholder glyph, which Android's font cannot draw. Requires
  the @spudly/ui release carrying NavIconView.
- fb233cc: Android: add a search entry point to the Recipes header (#888). The
  native stack header now carries a Search toggle that expands to the design
  system's SearchField in the header's title slot, wired to the screen's
  existing recipe search state — the same single search the web header drives —
  including the #611 syntax-help content. The field collapses back to the toggle
  when it loses focus with an empty term (the design-system #1066 mobile
  pattern); the labeled toggle stands in for the icon-only affordance until the
  design system ships a search glyph and the collapsing header search (#1066).
- 13acc2b: Fix an Android crash ("undefined cannot be used as a constructor")
  when a screen formatted a plural message — for example the Meals hub's entry
  and recipe counts. Hermes provides no Intl.PluralRules, and the @formatjs
  polyfills that supply it were never imported, so Lingui's plural formatting
  threw; the app's i18n module now loads the polyfills before any plural message
  is formatted.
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

- 464a4fe: Adopt the `no-page-styling/no-page-styling` ESLint rule at `error`
  for `packages/app/src` and `packages/web/src` (#803; the export already ships
  in the pinned @spudly/eslint-config 0.8.0): direct `tamagui` imports,
  `className`, and inline `style` props are now banned in app/web source, with
  carve-outs for the Tamagui provider bootstrap in the app entry points and
  per-file burn-down overrides tied to follow-ons #811–#815. TabNavigator now
  reads its tab-bar tint colors from the DS `eciperayTheme` object instead of a
  direct tamagui `useTheme` import.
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
- fd9c419: Fix Android sign-in and session restore failing with "Property
  'ReadableStream' doesn't exist" (#822): Hermes provides no web-streams globals
  while @supabase/supabase-js references them, so the app entry now loads
  `web-streams-polyfill/polyfill`
  (ReadableStream/WritableStream/TransformStream) before the Supabase client is
  created, with a regression test pinning that the globals are installed.
- 248371b: Fix the Android release bundle failing on master with "Could not find
  component config for native component" for the picker (#851): @spudly/ui
  16.3.0's compiled SelectField imports "./nativePicker.js" and Metro only
  applies platform-extension selection to extensionless requests, so the emitted
  nativePicker.native.js (which re-exports the picker through its
  codegen-registered bare entry) was never selected. The app's Metro resolver
  now tries the platform and ".native" variants of explicit ".js" imports on
  Android/iOS first — the same rewrite the design-system's storybook resolver
  applies to its sources — with regression tests pinning the selection. The
  Android workflow also no longer skips the AAB build and emulator suite on PRs
  that change the @spudly/ui version or the picker/Metro resolution surface, so
  this defect class surfaces on the PR that causes it instead of on the release
  PR.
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

### Minor Changes

- c99ef6f: iOS system share target (#749 tranche 2): Eciperay now appears in the
  iOS share sheet for text, web URLs/webpages, and images (expo-share-intent,
  with a native ShareExtension target, the group.com.eciperay app group shared
  between the app and the extension, and matching config-plugin activation rules
  so future prebuilds keep them). Shared content is classified and routed to the
  existing import screens with the payload pre-loaded, exactly as on Android: an
  image attachment goes to Import from Image (the first image is read and
  imported, with the usual duplicate warning flow), a bare URL goes to Import
  from URL, and any other text goes to Import from Text. A share received while
  signed out is held in memory and routed to its import screen as soon as the
  user signs in.

### Patch Changes

- 3589ab6: Fix the Android release build failing to find posthog-cli: resolve
  @posthog/cli relative to packages/app (where it is a direct devDependency)
  before falling back to the monorepo root.
- @eciperay/client@1.36.0
  - @eciperay/types@1.36.0

## 1.35.0

### Minor Changes

- 76aa2ac: Android system share target (#749 tranche 1): Eciperay now appears in
  the Android share sheet for text and images (expo-share-intent, with
  ACTION_SEND / ACTION_SEND_MULTIPLE intent filters on MainActivity and the
  matching config-plugin entry so future prebuilds keep them). Shared content is
  classified and routed to the existing import screens with the payload
  pre-loaded: an image attachment goes to Import from Image (the first image is
  read and imported, with the usual duplicate warning flow), a bare URL goes to
  Import from URL, and any other text goes to Import from Text. A share received
  while signed out is held in memory and routed to its import screen as soon as
  the user signs in. iOS sharing is a later tranche.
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
- e6f9bc1: Declare the app identifiers in `packages/app/app.json`
  (`ios.bundleIdentifier` and `android.package`, both `com.eciperay`, matching
  the committed native projects) so the `expo-share-intent` config plugin —
  which unconditionally reads `config.ios.bundleIdentifier` — no longer crashes
  generating the release Expo config, unblocking the Android release AAB build
  (#784).
- e86929a: Adopt the DS CookingModePage `cookLogForm` prop (#664): cooking mode
  on web and native now passes cook-log data (submit/skip/pending, title, notes
  placeholder, secondary label) to the DS page, which renders its dark
  RatingForm in place of the step view, instead of the hosts rendering their
  local CookLogForm inside a local dark shell. The local cook-log shells are
  deleted. The local CookLogForm/StarRatingInput components remain only for the
  Home surfaces, whose DS HomePage exposes no `cookLogForm` prop in @spudly/ui
  14.1.0.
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
- a04601f: Fix the Maestro 02-recipes flow (#773): DS 16 removed the recipe
  Status filter, and the chooser buttons expose only their visible labels in the
  Android hierarchy, so the flow now adds the Sort filter by its visible label
  instead of asserting the removed "Add Status filter" control.
- 506a166: PostHog error reports and log records from the native app now carry
  the app version and build: the app reads them from expo-application at
  analytics creation, registers them as PostHog super properties, and the shared
  analytics layer merges them explicitly into every captureException and log
  call (caller-supplied values win), so error triage can tell current-build
  errors from outdated-app noise.
- 372597c: Replace the local profile sections with DS ProfilePage data props
  (#666): web and app now pass `authorDisplay`, `familySharing`, and `showLess`
  data props (DS #873, @spudly/ui 14.3.0) to the DS `ProfilePage`, which renders
  those sections itself, and the seven local files — web's
  ProfileAuthorDisplaySection / ProfileFamilySharingSection /
  ProfileShowLessSection and app's AuthorDisplayForm / FamilySharingForm /
  ShowLessForm / profileSection primitives — are deleted. Settings behavior
  (author display, family sharing grants, show-less preferences) is unchanged;
  the hosts keep the queries, form state, and mutations.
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

- bb690d4: Recipes list: the "Your recipes" section title, the discovery author
  byline, the load and load-more error messages, and the recipe status labels
  (Idea / Evolving / Perfected / Abandoned, shared with the recipe form) now
  flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale) instead
  of hardcoded strings, on web and native.
- dedd73a: Cooking mode: the ingredients heading (including the "scaled to"
  variant) and the cook-log notes placeholder now flow through the app's Lingui
  catalogs (en-US and en-XA pseudo-locale) instead of hardcoded strings, on web
  and native.
- 463d9eb: Home page: the title, subtitle, Browse/Add/Shared-with-me labels,
  recently-viewed section title, and empty message — plus the native
  Shared-with-me screen title — now flow through the apps' Lingui catalogs
  (en-US and en-XA pseudo-locale) instead of hardcoded shared constants. The
  native app gains its first I18nProvider wiring for this copy.
- 7a9b53e: Add menu: the add-recipe menu options' labels and descriptions now
  flow through the app's Lingui catalogs (en-US and en-XA pseudo-locale) instead
  of hardcoded strings, on web and native — each platform keeps its own wording
  where the two differed.
- be3fbe9: Meal plan editor: each selected entry now shows a per-entry Day field
  (@spudly/ui 11.2, design-system #673). Setting an entry's day and saving
  persists it, and the meal plan detail week view groups the entry under that
  day.
- a738d81: Fix the Add tab reopening a completed import's review page: accepting
  an import, starting edits on it, or finishing a manual entry now resets the
  Add stack to its root before switching to the Recipes tab, so tapping Add
  starts a fresh import flow.
- 2a252b0: Adopt @spudly/ui 10.0.0 and supply the Eciperay voice at the app
  root: shared design-system screens and controls now speak in Eciperay's own
  warm, encouraging voice — plain where a label should be plain, and plain in
  errors — on both web and native. The temporary ScreenContainer patch is gone,
  replaced by the design system's durable fix.
- 7c3a765: Fixed the Android release bundle failing to build: the app now
  composes its Lingui .po catalog compilation into Metro through a transformer
  that lives in the app package and delegates to the app's own React Native
  babel transformer, instead of @lingui/metro-transformer — which is hoisted to
  the monorepo root and silently delegated to the root's older React Native
  toolchain, whose parser cannot handle Flow syntax in the app's react-native
  version and failed the bundle on react-native's own sources.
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
- 233bc5e: Meals can now carry direct ingredients on native and through the MCP
  tools, completing the direct-ingredients feature (#362): the native meal
  detail screen lists a meal's direct ingredients with quantity, servings, and
  servings-scaled nutrition, the native meal form can add, edit, and remove
  direct ingredients and can save a meal built from direct ingredients alone,
  and the MCP `create_meal` / `update_meal` tools accept an `ingredients` list
  (at least one recipe or direct ingredient is required; omitting the list on
  update preserves the stored ingredients).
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

- a149e08: Android deep links now open the matching in-app screen (#484): the
  manifest delivers every URL under the app's own scheme to MainActivity
  (previously only the `auth` host was registered, so other links failed with
  "No Activity found to handle Intent"), the navigation linking config lives in
  its own module covering both the production and dev schemes, and in-app URL
  opens go through a helper that swallows a failed open instead of leaking an
  unhandled rejection.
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
- a88e931: The app's Recipes tab is now the unified browse (#412): your own
  recipes appear first, followed by the recipes shared with you (badged
  "Shared", opening their public permalink, with no log-cook control on shared
  rows), and the public Discover catalog appears below in its own section — all
  under the one search/filter bar, with each section loading more as you scroll
  and showing its own error state if its first page fails. Home's "Shared with
  me" entry and the shared-with-me deep link now land on the Recipes tab, and
  the old standalone Shared with me screen redirects there.
- Updated dependencies [717a009]
- Updated dependencies [8f1506d]
- Updated dependencies [99ef1b0]
  - @eciperay/client@1.34.2
  - @eciperay/types@1.34.2

## 1.34.1

### Patch Changes

- 70f3d1c: Android release build fixed (#466): the release AAB and emulator jobs
  failed evaluating the `:expo` project because expo-constants' Gradle script
  still reads the legacy `libraryVariants` API that AGP 9's new DSL removed (a
  regression from the Expo autolinking wiring in #464). The app now sets AGP's
  documented `android.newDsl=false` compatibility opt-out in
  `gradle.properties`, restoring the previous DSL so the release build
  configures cleanly. With configuration fixed, dependency resolution then
  exposed a second failure: `settings.gradle`'s
  `RepositoriesMode.PREFER_SETTINGS` silently discards the per-package
  `local-maven-repo` directories expo-modules-autolinking registers at project
  level for its AAR-published modules (expo.modules.asset,
  host.exp.exponent:expo.modules.*), so those artifacts could not be found in
  google()/mavenCentral()/jitpack. The settings-level repositories now mirror
  every `local-maven-repo` directory shipped under node_modules — scanning both
  the app and workspace-root node_modules trees, including packages nested
  inside other packages' node_modules, because npm hoisting makes any one
  package's location unstable across installs. With resolution fixed, the
  fixture build then failed `:expo:checkReleaseAarMetadata`: Expo SDK 58's
  AAR-published modules declare `minCompileSdk 37` in their AAR metadata while
  the project compiled against Android 36. The project now compiles against
  Android 37 (`compileSdkVersion 37`, build-tools 37.0.0, and the CI Android
  setup installs the android-37 platform); `targetSdkVersion` stays 36, so
  runtime behavior is unchanged. No user-facing behavior changes.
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
- 697d575: Recipe image cropping now actually crops on native (#453): Expo
  autolinking is wired into the app (use_expo_modules! in the iOS Podfile and
  the expo-autolinking-settings Gradle plugin on Android), so the
  expo-image-manipulator module is registered and applying a crop in the recipe
  form produces the cropped image instead of silently passing the original photo
  through. Web cropping is unchanged. Linking ExpoModulesCore also raises the
  app's minimum iOS version from 15.1 to 16.4 (the pod's deployment-target
  floor).
- 20fdd94: Recipe image upload now offers **Take photo** beside the existing
  browse/choose controls (#405): in the app it opens the camera after the
  existing camera-permission flow, and on web it uses a camera-capture file
  input, so a photo can be snapped in place instead of leaving for the camera
  app first. Captured photos flow through the same upload and preview path as
  picked images.
- @eciperay/client@1.34.1
  - @eciperay/types@1.34.1

## 1.34.0

### Minor Changes

- 43e20fc: Design-system page migrations and the cook-log rework merged since
  v1.33.0: meals, shopping, account, and auth flows now render from @spudly/ui;
  the cook log uses the design-system CookLogForm (star rating and notes) on the
  recipe detail, recipe list, and cooking-mode surfaces; the profile
  feedback-shortcut toggle is restored.

### Patch Changes

- 6f47f34: Web and app icons now render through the design system: both hosts'
  `Icon` components map the app's icon names onto the semantic components from
  `@spudly/ui/icons` (Home, Recipes, Shared, Add, Tags, Profile, Meals, Warning,
  Feedback) instead of `react-icons` (web) and `react-native-vector-icons`
  (app). The `@eciperay/icons` package is removed; the tab-to-icon mapping stays
  app-owned and now lives in `packages/app/src/navigation/tabIcons.ts`. Same
  glyphs, sizes, colors, and accessibility labels — no visible change intended.
- 912dcd2: In the mobile app, an invalid or expired session token during the
  authenticated-session lifecycle now ends in the normal signed-out flow instead
  of surfacing as an unhandled error. A transient authentication-service outage
  no longer signs out a still-valid session (the server answers 503 for a
  transient token lookup failure instead of 401, and the unavailable lookup is
  logged server-side so the outage is visible to operators).
- eca7385: App recipe lists no longer cycle automatic pagination retries after a
  failed next page (#371): on the Recipes and Shared with me screens, a failed
  next-page load now stops automatic loading and shows an error alert under the
  list ("Couldn't load more recipes.") with a "Try again" action that retries
  the failed page manually — mirroring the web hosts' fix in #319.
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
- 5061f61: A network-level fetch failure during the authenticated session sync
  (e.g. "Failed to fetch" when the API is momentarily unreachable) is now a
  handled failure instead of an unhandled exception: createApiClient surfaces it
  as a typed network error, and the session lifecycle reports it and keeps the
  still-valid session signed in rather than rethrowing it.
- 2d59292: Importing a recipe that already exists in your library (same title
  and same ingredients) now warns you before a second copy is created, on text,
  URL, and image imports in the web app and the mobile app. The warning names
  the existing recipe; choosing to import anyway creates the second copy.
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
