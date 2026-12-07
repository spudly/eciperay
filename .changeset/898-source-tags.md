---
"@eciperay/server": patch
"@eciperay/types": patch
---

Map source category, cuisine, and keywords to tags on import (#898). The schema.org parser and the Claude fallback parser now carry the source's declared classification on `RecipeImport.sourceTagNames` (normalized, deduped, capped at 10), and import preparation resolves those names deterministically against the importing user's existing tags — matched tags attach ahead of the AI-selected tags, and unmatched values are dropped and logged to the PostHog log pipeline with the saved recipe's id for later review and backfill.
