---
'@eciperay/app': patch
---

Meal plan detail: the entry and move picker panels and the
"Move to day…" trigger now render inside @spudly/ui's
MealPlanDetailPage from host-supplied picker view-models
(design-system #1062), instead of host-composed Tamagui panels
(#811). The hosts keep the picker state, search, and callbacks
only — no page-level styling remains in the meal-plan picker
files, and their no-page-styling / no-direct-stacks /
no-margin-spacing ESLint overrides are removed.
