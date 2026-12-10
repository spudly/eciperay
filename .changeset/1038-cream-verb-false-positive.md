---
"@eciperay/client": patch
---

Fix a data-quality false positive in recipe warnings (#1038): the missing-ingredient matcher no longer treats verb uses of a lexicon term as ingredient mentions — "cream together", "cream the butter", "flour the surface", "butter the pan", "sugar the rim", and coordinated forms like "butter and flour the pan" no longer flag cream/flour/butter/sugar as missing. Genuine noun mentions still warn (a step that folds in cream when cream is not listed still flags, including in a later step after a verb use). Regression tests cover the verb forms and the preserved true positives.
