---
'@eciperay/types': patch
'@eciperay/client': patch
'@eciperay/server': patch
---

Add the component/sub-recipe model (#1063 tranche 1 of 3): an ingredient row can
now be a third kind, 'recipe', referencing another recipe through
`componentRecipeId` (migration 042 — no new table; the reference rides the
existing ingredients storage and versioning, and deleting a component sets it
null so parents degrade gracefully). The row's quantity/unit express the amount
as a batch multiplier anchored on the component's own servings/yield (1 = one
full component batch; a servings quantity converts through the servings anchor).
One shared expansion function, `expandComponentReferences` in @eciperay/client's
recipeScaling (mirrored on the server), resolves recipe rows into the
component's ingredients scaled exactly once — nested components recurse with a
depth cap, and a deleted, inaccessible, or cyclic component expands to a
graceful "component unavailable" placeholder instead of an error. Server save
paths reject references that would create a cycle (direct or transitive,
depth-capped walk) and recipe rows that name no component. Display/editor,
shopping-list, nutrition, and cook-mode integration follow in tranches 2 and 3.
