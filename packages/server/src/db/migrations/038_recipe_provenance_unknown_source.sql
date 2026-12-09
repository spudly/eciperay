-- Allow the explicit `unknown` provenance source (#983): #831 added
-- `unknown` to the provenance model — the RecipeProvenanceSource type,
-- the RecipeProvenanceSchema zod enum, the admin Data Quality editor,
-- and `defaultVisibilityForProvenance` — as a SET provenance record
-- meaning "the source genuinely isn't known" (Stephen's 2026-12-03
-- decision: it satisfies the make-public provenance requirement,
-- distinct from a null provenance that was never recorded). Migration
-- 029's `recipes_provenance_source_check` was never extended to match,
-- so every write of an `unknown` provenance — the admin
-- `adminSetProvenance` action first, via the Data Quality page —
-- failed in production with a check-constraint violation. This
-- migration realigns the database constraint with the provenance
-- model: the full #609 source set plus `unknown`. Null stays allowed
-- (the check passes on null) for legacy rows the backfill could not
-- classify.

alter table recipes
  drop constraint if exists recipes_provenance_source_check;

alter table recipes
  add constraint recipes_provenance_source_check
  check (provenance_source in (
    'original', 'ai_generated', 'import_url', 'import_cookbook_photo',
    'import_text', 'import_bulk', 'shared_clone', 'other', 'unknown'
  ));
