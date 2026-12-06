-- Total time (#899): schema.org recipes may carry only a totalTime,
-- with no prepTime/cookTime split. Store that total on the version
-- alongside prep/cook so totalTime-only imports keep their time info.
-- Nullable: most recipes have no separately stored total (their total
-- is derived from prep + cook at display/export time).

alter table recipe_versions
  add column if not exists total_time_min integer;
