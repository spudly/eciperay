---
"@eciperay/app": patch
"@eciperay/client": patch
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/web": patch
---

Fix URL imports mangling a text recipe yield to 4 servings (#897). The schema.org parser now extracts the count from common yield forms — a leading number ("24 cookies", "1 loaf"), ranges ("6-8 servings"), and "Makes 12 muffins" — and only falls back to 4 when the source states no yield (or a yield with no number). The yield as stated is preserved in a new optional `yieldText` field on the recipe version (migration 034 adds `recipe_versions.yield_text`), carried through import, clone, and export, and shown by the display surfaces instead of a servings label: recipe list and home subtitles, the recipe detail overview at its base servings, the public recipe page, and the recipe JSON-LD `recipeYield`.
