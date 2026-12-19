---
"@eciperay/types": patch
"@eciperay/server": patch
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Recipe detail now shows each ingredient's per-serving calories and net carbs (#1275), computed server-side from the same per-ingredient nutrition values as the recipe totals. Ingredients that could not be counted are visibly marked "not counted in nutrition totals" instead of silently showing nothing, and net carbs read as unknown when an ingredient's fiber is unknown.
