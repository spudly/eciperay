-- Component / sub-recipes (#1063 tranche 1): an ingredient row can
-- reference another recipe. No new table — the reference rides the
-- existing ingredients storage and versioning, following the #896
-- pattern of extending the flat row: `kind` gains 'recipe', and the new
-- `component_recipe_id` column carries the referenced recipe.
--
-- The row's quantity expresses how much of the component is needed as
-- a count of the component's own servings (reference servings, per the
-- revised #1063 plan); unit is null and name is a save-time snapshot of
-- the component's title.
--
-- The foreign key is ON DELETE SET NULL, deliberately: deleting a
-- component must degrade its parents gracefully (a placeholder line at
-- read/expansion time), never cascade-delete parent rows or block the
-- deletion. That is also why there is no NOT NULL / kind-consistency
-- check on the column — a recipe row whose component was deleted
-- legitimately carries a null reference. Save-time validation (the row
-- must name a component, and the reference must not create a cycle)
-- lives in the server save path, not in storage constraints.

alter table ingredients
  add column if not exists component_recipe_id uuid
    references recipes(id) on delete set null;

create index if not exists ingredients_component_recipe_id_idx
  on ingredients(component_recipe_id)
  where component_recipe_id is not null;

alter table ingredients
  drop constraint if exists ingredients_kind_check;

alter table ingredients
  add constraint ingredients_kind_check
    check (kind in ('ingredient', 'heading', 'recipe'));
