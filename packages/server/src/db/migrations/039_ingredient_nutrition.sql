-- Per-ingredient nutrition cache (#1051, tranche 1 of the approved plan).
--
-- Nutrition today is one whole-recipe AI estimate per recipe version
-- (migration 013) with no provenance. The #1051 lookup chain — USDA
-- FoodData Central (primary) -> Open Food Facts (fallback) -> a
-- one-time stored AI estimate — resolves PER INGREDIENT, so the
-- resolved values live in one shared cache keyed by normalized
-- ingredient name: one row is reused across every recipe and meal
-- that names the ingredient, which is what makes the calc-time
-- re-check of ai-estimate rows (and their upgrade to real source
-- data) cheap and global.
--
-- Provenance follows the #609 pattern (a type plus a validated
-- value): `provenance` is one of the three chain tiers, `source_ref`
-- carries the FDC fdcId or the OFF code (null for AI estimates), and
-- `source_dataset` / `source_brand` record which USDA dataset or
-- brand a value came from. Per-100g values; fiber and sugar are
-- nullable because Open Food Facts sometimes lacks them (a null fiber
-- means net carbs are omitted, per the #613 derivation rule).
--
-- No backfill: existing recipes and meals keep their stored values
-- until their next edit/refresh. The denormalized flags below default
-- to describing legacy rows accurately — every pre-#1051 stored value
-- IS a whole-recipe AI estimate, and none came from Open Food Facts.

create table if not exists ingredient_nutrition (
  id              uuid primary key default gen_random_uuid(),
  normalized_name text not null unique,
  display_name    text not null,
  calories_kcal   double precision,
  protein_g       double precision,
  carbs_g         double precision,
  fiber_g         double precision,
  fat_g           double precision,
  sodium_mg       double precision,
  sugar_g         double precision,
  provenance      text not null
    check (provenance in ('usda_fdc', 'open_food_facts', 'ai-estimate')),
  source_ref      text,
  source_dataset  text
    check (
      source_dataset is null
      or source_dataset in ('foundation', 'sr_legacy', 'branded')
    ),
  source_brand    text,
  match_status    text not null default 'unconfirmed'
    check (match_status in ('auto', 'confirmed', 'unconfirmed')),
  matched_name    text,
  last_checked_at timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- The self-upgrade working set: ai-estimate rows re-checked against
-- USDA -> OFF on every nutrition calculation.
create index if not exists ingredient_nutrition_ai_estimate_idx
  on ingredient_nutrition (provenance)
  where provenance = 'ai-estimate';

-- Links from the rows that consume nutrition. Ingredient IDs are
-- preserved across version rewrites (#643), so the link survives
-- edits; null means the ingredient was never resolved.
alter table ingredients
  add column if not exists nutrition_id uuid
    references ingredient_nutrition(id);

alter table meal_ingredients
  add column if not exists nutrition_id uuid
    references ingredient_nutrition(id);

-- Denormalized aggregate flags, so list/plan payloads can flag
-- estimated values and OFF attribution without a join per recipe.
alter table recipe_versions
  add column if not exists nutrition_has_ai_estimate boolean not null default true,
  add column if not exists nutrition_has_off boolean not null default false;

alter table meal_ingredients
  add column if not exists nutrition_has_ai_estimate boolean not null default true,
  add column if not exists nutrition_has_off boolean not null default false;
