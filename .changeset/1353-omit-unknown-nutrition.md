---
"@eciperay/client": patch
---

Recipe detail ingredient nutrition notes now omit unknown values instead of rendering "net carbs unknown" (#1353): an ingredient whose net carbs cannot be computed shows only its calories, and in general only nutrition segments with known values are shown.
