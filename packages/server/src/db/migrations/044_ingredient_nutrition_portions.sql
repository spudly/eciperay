-- Count-unit portion data (#1279): a count line ("2 slices", "3 cloves")
-- can only convert to grams from the matched source entry's own
-- portions — USDA foodPortions / branded serving size, OFF serving
-- size — or, when the entry carries none, the stored AI portion
-- fallback. Portions are stored on the cache row (and on pending
-- candidates, so a confirmed match keeps them) as a JSON list of
-- {"label": text, "grams": number} for ONE portion.
--
-- No backfill: rows resolved before this migration carry no portions
-- and count lines against them stay partial until the row upgrades.

alter table ingredient_nutrition
  add column if not exists portions jsonb not null default '[]'::jsonb;

alter table ingredient_nutrition
  add column if not exists portions_ai_estimate boolean not null default false;

alter table ingredient_nutrition_candidates
  add column if not exists portions jsonb not null default '[]'::jsonb;
