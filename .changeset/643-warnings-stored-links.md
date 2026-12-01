---
'@eciperay/client': patch
---

Tighten recipe warning kind (a) (#643 warnings tranche): `computeRecipeWarnings` now derives unmentioned-ingredient warnings from stored `ingredientReferences` only, via the new exported `computeUnreferencedIngredientWarnings`. A version with no references at all (legacy, never linked) no longer warns — matching cook mode's fallback — and a text mention without a stored link now warns, since the missing link is the gap the owner warning exists to surface. Kind (b) (instructions mentioning ingredients not on the list, deterministic lexicon) is unchanged.
