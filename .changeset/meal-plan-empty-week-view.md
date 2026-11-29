---
'@eciperay/client': patch
---

Fix the meal plan week view for empty plans (#646): `groupMealPlanEntriesByDay` now fills the plan's declared date range even when the plan has no entries, so a newly created empty plan renders its day sections — and their Add meal / Add recipe actions — instead of falling back to the flat entry list, which has no way to add a first entry.
