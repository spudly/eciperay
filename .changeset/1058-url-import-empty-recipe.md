---
"@eciperay/server": patch
---

Fix URL import creating empty "Unknown Recipe" shells (#1058): when extraction produces no ingredients and no instructions, `POST /api/recipes/import/url` now fails with HTTP 422 ("Sorry, we weren't able to find the recipe on that page.") and creates no recipe, instead of saving a placeholder recipe whose description was a rewriter refusal sentence. AI refusal output ("I cannot rewrite this…") is never persisted as a title or description — the description-rewrite, description-generation, parse, and reword passes all treat a refusal as no output, and a reword that drops all recipe content counts as a reword failure. Duplicate detection never matches a recipe with no ingredients and no instructions, so a pre-existing empty shell can no longer block a legitimate import with a 409. Regression tests cover the 422/no-create import and the duplicate-of-empty import.
