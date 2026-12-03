---
'@eciperay/client': patch
---

Add a third recipe warning kind (#768): `collective-mention`. When an instruction refers to ingredients collectively ("add the spices", "the cheeses", "the dry ingredients") instead of naming each ingredient individually, `computeRecipeWarnings` now warns once per collective term at the first step using it. Recipe owners see the new warning line on the web and app detail pages alongside the existing warnings.