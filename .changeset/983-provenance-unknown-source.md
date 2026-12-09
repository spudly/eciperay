---
"@eciperay/server": patch
---

Fix the admin Data Quality set-provenance failure (#983): migration 038 extends the `recipes_provenance_source_check` database constraint to allow the explicit `unknown` provenance source. #831 added `unknown` to the `RecipeProvenanceSource` type, the provenance zod schema, and the admin editor — a set provenance record meaning the source genuinely isn't known, which satisfies the make-public provenance requirement — but migration 029's check constraint was never updated, so `adminSetProvenance` (and any other write of an `unknown` provenance) violated the constraint in production. The constraint now carries the full canonical source set, pinned by a migration test against the values migration 029 allowed plus `unknown`.
