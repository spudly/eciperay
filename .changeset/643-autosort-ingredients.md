---
'@eciperay/client': patch
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/server': patch
---

Ingredient lists auto-sort by instruction order (#643 amendment tranche,
Stephen's 2026-11-21 plan of record): a new shared
`sortIngredientsByInstructionUse` in `@eciperay/client` orders ingredients
by the first instruction step that references them (via the stored
`ingredientReferences`), with ingredients no step references keeping their
relative position after the referenced ones. Recipe detail (web, app, guest,
and the public/SSR page), the cook-mode full-list panel, and the print view
now present ingredients in that order; a recipe with no stored links keeps
its previous list order exactly. The flat ingredient list stays canonical
for scaling, shopping lists, and nutrition.

Drag-and-drop reordering of the ingredient list is removed — auto-sort
replaces it. The web recipe form no longer renders a drag handle for
ingredient rows and excludes them from the drag container (instruction
reordering is untouched), and both the web and native edit forms display
ingredient rows in auto-sort order and save them in that order, so the
persisted `sortOrder` follows first use on every save.
