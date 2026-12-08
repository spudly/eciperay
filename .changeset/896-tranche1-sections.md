---
"@eciperay/types": patch
"@eciperay/server": patch
"@eciperay/client": patch
---

Instruction sections, ingredient groups, and step names — model, import, and export (#896 tranche 1): `Instruction` gains `kind: 'step' | 'heading'` plus `title: string | null` (a step's HowToStep.name), and `Ingredient` gains `kind: 'ingredient' | 'heading'`; heading rows carry their text in the existing body/name fields and occupy a normal ordering slot (migration 036, defaults only, no backfill). The schema.org importer now preserves structure instead of flattening it — named HowToSections emit heading rows, named steps keep their name as the title, nested sections become sibling headings — and the WPRM importer walks ingredient groups and instruction groups in DOM order emitting heading rows (card identity/count matching still counts only ingredient/step rows). `buildRecipeJsonLd` regroups consecutive step runs back into HowToSections with continuous step-only positions and step names, and omits ingredient headings from `recipeIngredient`. Flat-list consumers (scaling, print, version compare, AI ingredient linking, step timing, meal cook plans) skip heading rows; clone, form, and MCP round-trips pass kind/title through untouched. No visual change — DS rendering is tranche 2 (spudly/design-system#1081) and host wiring is tranche 3.
