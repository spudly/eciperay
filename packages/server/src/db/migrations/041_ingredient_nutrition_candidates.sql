-- Unconfirmed nutrition-match candidates (#1051, DQ matching tranche).
--
-- When the USDA -> Open Food Facts lookup finds source entries for an
-- ingredient but none scores at or above the auto-accept threshold,
-- the resolver stores an AI estimate (provenance `ai-estimate`,
-- match_status `unconfirmed`) — and, until now, threw the candidates
-- away, so there was nothing for a user to confirm or correct. This
-- table keeps those below-threshold candidates, one row per source
-- entry, keyed to the estimate row they were proposed for, so the
-- admin data-quality queue can present them: confirming one upgrades
-- the estimate row IN PLACE to the candidate's real-source values
-- (the same in-place upgrade the self-upgrade rule performs), and
-- rejecting them all records that the estimate stands.
--
-- Per-100g values mirror `ingredient_nutrition` (migration 039):
-- fiber and sugar stay nullable because Open Food Facts sometimes
-- lacks them (a null fiber omits net carbs, per #613). Provenance
-- follows the #609 type + validated-value pattern: `provenance` is
-- the source tier and `source_ref` the FDC fdcId / OFF code that
-- makes the proposed match traceable.

create table if not exists ingredient_nutrition_candidates (
  id              uuid primary key default gen_random_uuid(),
  nutrition_id    uuid not null
    references ingredient_nutrition(id) on delete cascade,
  provenance      text not null
    check (provenance in ('usda_fdc', 'open_food_facts')),
  source_ref      text not null,
  source_dataset  text
    check (
      source_dataset is null
      or source_dataset in ('foundation', 'sr_legacy', 'branded')
    ),
  source_brand    text,
  matched_name    text not null,
  score           double precision not null,
  calories_kcal   double precision,
  protein_g       double precision,
  carbs_g         double precision,
  fiber_g         double precision,
  fat_g           double precision,
  sodium_mg       double precision,
  sugar_g         double precision,
  created_at      timestamptz not null default now(),
  unique (nutrition_id, provenance, source_ref)
);

-- The DQ queue reads candidates by their estimate row.
create index if not exists ingredient_nutrition_candidates_nutrition_idx
  on ingredient_nutrition_candidates (nutrition_id);
