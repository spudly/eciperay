---
"@eciperay/client": patch
---

Fix a data-quality false positive in recipe warnings (#1067): multi-token lexicon terms in the missing-ingredient matcher now match only as a phrase — tokens adjacent, in order, with the existing singularization handling — instead of merely co-occurring anywhere in a step. "Sesame dressing" plus "chili oil" in one step no longer warns "sesame oil", and analogous co-occurrences (olive / oil, chili / powder) no longer warn. Single-token terms are unchanged, and genuine phrase mentions still warn (a step that says "add the sesame oil" with no sesame oil listed still flags). Regression tests cover the Dan Dan Edamame Salad repro, the preserved true positives, and plural phrase forms.
