---
"@eciperay/server": patch
---

Serving-unit ingredients now count toward recipe nutrition (#1383): when an ingredient's unit is a labeled serving (scoop, packet, sachet, pouch, package, serving, container), nutrition resolves per serving from the matched branded/label entry's serving portion (Open Food Facts or USDA branded) instead of requiring a gram weight, and a generic backstop counts a protein-powder scoop from the database reference-weight store (migration 046 seeds the standard whey label serving) when no specific product matches. Provenance flags stay accurate — AI-estimated serving portions still flag the total as AI-estimated, and OFF-sourced values still carry the Open Food Facts flag.
