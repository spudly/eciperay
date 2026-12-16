---
'@eciperay/types': patch
'@eciperay/client': patch
'@eciperay/server': patch
---

Add the component/sub-recipe model (#1063 tranche 1 of 3): an ingredient row can
now be a third kind, 'recipe', referencing another recipe through
`componentRecipeId` (migration 042 — no new table; the reference rides the
existing ingredients storage and versioning, and deleting a component sets it
null so parents degrade gracefully). The row's quantity is its
reference servings — how many servings of the component the parent uses — with
unit null and name a save-time snapshot of the component's title. One shared
expansion function, `expandRecipeIngredients` in @eciperay/client's
componentExpansion (re-exported for the server), resolves recipe rows into the
component's ingredients scaled exactly once via
componentScale = parentScale × (referenceServings ÷ componentServings) —
nested components recurse with a depth cap of 5, and a deleted, inaccessible,
or cyclic component expands to a graceful placeholder instead of an error.
Server save paths validate that each component is readable by the recipe's
owner (own + public recipes), reject references that would create a cycle
(direct or transitive, depth-capped walk) and recipe rows that name no
component, and normalize recipe rows (snapshot name, null unit) on save.
Display/editor, shopping-list, nutrition, and cook-mode integration follow
in tranches 2 and 3.
