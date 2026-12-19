---
"@eciperay/server": patch
---

Round recipe nutrition values to nutrition-label precision at the source (#1271): calories to a whole number, macros to at most one decimal, sodium to whole mg, and prepared weight to whole grams. The rounding is applied where refreshRecipeNutrition stores its per-serving totals and in the row-mapping layer that serves stored rows, so the API, web, and app all show the same label-style values (e.g. 0.000625 g fat now presents as 0) instead of raw float sums; meal and meal-plan aggregate totals are rounded on output as well.
