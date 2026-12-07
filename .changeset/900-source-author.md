---
"@eciperay/app": patch
"@eciperay/client": patch
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/web": patch
---

Capture the source author name on URL import (#900). The schema.org parser now reads `author` — a Person/Organization object, an array of them, or a plain string — and carries the name through the import shape onto the recipe's provenance record (migration 035 adds `recipes.provenance_author`, following the #609 provenance pattern). The recipe detail attribution line credits the author alongside the linked source when one was captured: "Recipe from juliasalbum.com by Julia". Imports whose source names no author are unchanged.
