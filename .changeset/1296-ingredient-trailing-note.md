---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Recipe detail now renders each ingredient's per-serving calories and net carbs as a muted trailing note beside the ingredient line (#1296, @spudly/ui 19.1.0's `trailingNote` on `RecipeDetailPageIngredient`) instead of appending the values to the ingredient label text. Ingredients without counted nutrition render no note.
