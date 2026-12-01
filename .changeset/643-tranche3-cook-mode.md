---
'@eciperay/client': patch
'@eciperay/web': patch
'@eciperay/app': patch
---

Cook mode per-step ingredients (#643 tranche 3): recipe cook mode (web and app)
now passes each instruction step's own scaled-ingredients panel to the DS
CookingModePage (v14.3.0's per-step `ingredients` on CookingModePageStep),
derived by a new shared `buildCookingModeSteps` in `@eciperay/client` from the
step's stored `ingredientReferences`. A step shows only its referenced
ingredients (a divided ingredient shows its full scaled line in each referencing
step), a step referencing nothing in a linked recipe hides the panel, and a
partially linked recipe's unreferenced ingredients gather under a "Mise en
place" heading on the first step. A recipe with no links at all keeps the
previous behavior — the page-level full ingredient list on every step. Meal cook
mode is unchanged: MealCookPlan steps carry no `ingredientReferences`, so there
is nothing per-step to derive for meals yet.
