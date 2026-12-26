# @eciperay/mcp-server

## 1.38.3

### Patch Changes

- @eciperay/types@1.38.3

## 1.38.2

### Patch Changes

- @eciperay/types@1.38.2

## 1.38.1

### Patch Changes

- @eciperay/types@1.38.1

## 1.38.0

### Patch Changes

- @eciperay/types@1.38.0

## 1.37.9

### Patch Changes

- @eciperay/types@1.37.9

## 1.37.8

### Patch Changes

- @eciperay/types@1.37.8

## 1.37.7

### Patch Changes

- @eciperay/types@1.37.7

## 1.37.6

### Patch Changes

- @eciperay/types@1.37.6

## 1.37.5

### Patch Changes

- Updated dependencies [fa106ad]
- Updated dependencies [26ff4c0]
  - @eciperay/types@1.37.5

## 1.37.4

### Patch Changes

- Updated dependencies [8aa4308]
- Updated dependencies [5a60de2]
- Updated dependencies [3ce2802]
- Updated dependencies [4caf881]
  - @eciperay/types@1.37.4

## 1.37.2

### Patch Changes

- Updated dependencies [a01931c]
- Updated dependencies [09c81a3]
- Updated dependencies [dd2c758]
- Updated dependencies [55756dd]
- Updated dependencies [6bf4ff2]
  - @eciperay/types@1.37.2

## 1.37.0

### Patch Changes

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

- 428112d: Move eciperay to Node 26.3.0, the shared standard with the other
  repos: .nvmrc pins 26.3.0, CI and the Docker images run Node 26, and engines
  require >=26.0.0. This removes the npm EBADENGINE warning for
  pseudolocale@3.1.0, which requires Node >=24.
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

- Updated dependencies [050ee76]
- Updated dependencies [69f71a5]
  - @eciperay/types@1.36.1

## 1.36.0

### Patch Changes

- @eciperay/types@1.36.0

## 1.35.0

### Minor Changes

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

## 1.34.2

No changes in this release.

## 1.34.1

### Patch Changes

- 6c51c21: MCP `update_recipe` can now edit recipe ingredients and instructions
  (#410): pass `versionId` (from `get_recipe`) naming the version to edit, and
  the change is applied atomically — an editable draft version is edited in
  place, while naming the active version branches a new version from it and
  leaves the original untouched in history. Metadata fields in the same call
  land on the same version. The edited version stays a draft by default; pass
  `activate: true` to make it active. Metadata-only updates behave exactly as
  before.

## 1.34.0

### Patch Changes

- bdb63f2: The MCP server can now write meals and meal plans, not just read
  them: create, update, and delete meals and meal plans; add and remove recipes
  in a meal with per-recipe servings; and add, remove, and reorder meal plan
  entries (meals or standalone recipes) with per-entry quantities. New
  list_meals and get_meal read tools round out the meal surface, so a full meal
  plan can be built and maintained end-to-end through MCP.
