-- Partial nutrition totals (#1276): a recipe whose ingredients are
-- only partially matched/converted must not store status 'ready' with
-- a confident, wrong total. The refresh now stores 'partial' when any
-- ingredient was skipped, so both status checks gain that value.

alter table recipe_versions
  drop constraint if exists recipe_versions_nutrition_status_check;

alter table recipe_versions
  add constraint recipe_versions_nutrition_status_check
    check (
      nutrition_status is null
      or nutrition_status in ('pending', 'ready', 'partial', 'failed')
    );

alter table meal_ingredients
  drop constraint if exists meal_ingredients_nutrition_status_check;

alter table meal_ingredients
  add constraint meal_ingredients_nutrition_status_check
    check (
      nutrition_status is null
      or nutrition_status in ('pending', 'ready', 'partial', 'failed')
    );
