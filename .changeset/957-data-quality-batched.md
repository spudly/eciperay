---
"@eciperay/server": patch
---

Admin Data Quality page loads in constant time regardless of recipe count (#957): GET /admin/data-quality no longer loads every recipe's full detail one at a time, serially. The candidate query now computes the cheap column-level flags (image, provenance, ingredient/instruction existence) in SQL so provably clean recipes never get a detail load, and all remaining candidates' details are loaded in a single batched `id = any($1)` query and grouped in memory — the returned queue is identical, computed by the same shared recipeWarnings module.
