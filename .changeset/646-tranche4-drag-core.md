---
'@eciperay/client': patch
---

Meal plan drag-and-drop core for #646 tranche 4: a new `moveEntry`
plan edit (cross-day move and within-day reorder in one splice,
saved through the existing whole-plan PUT with its 409 rebase),
drag/drop id encoding and drop resolution (`mealPlanDrag.ts`), the
member move-between-meals input builders, and the drop-on-a-day
wrap builder that creates a new meal with the dropped recipe or
ingredient as its sole member. The drag UI itself is host wiring
that waits on the design system's drag-handle/droppable render
props (design-system #965) — the DS owns no drag dependency, and
`MealPlanDetailPage` does not yet expose a handle or droppable
slot for its entry/member rows.
