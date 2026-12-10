---
"@eciperay/client": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Own-library browse modes host adoption (#794, tranche 3 remainder): the web and native Recipes hosts now wire the DS browse-mode contract that spudly/design-system#1140 shipped in @spudly/ui 17.2.0 — a mode switcher (All / Categories / A–Z / By ingredient) above the own section, grouped own sections computed with the client's tranche-3 grouping helpers over own + shared + saved recipes, and the By-ingredient picker fed by `GET /recipes/ingredient-names`, whose selection applies the existing `ingredient` list filter. A–Z applies the server `title` sort so letter groups stay correct across pages; the web host persists the mode in location state alongside the #468 filter values (restored on Back), and the client gains the page-vocabulary translation helpers (`recipeBrowseModeToPageValue` / `recipeBrowseModeFromPageValue`) for the one spelling difference at the DS boundary (`a-z` vs `az`). Discovery is never grouped.
