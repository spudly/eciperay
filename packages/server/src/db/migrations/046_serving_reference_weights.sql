-- Serving reference weights (#1383).
--
-- Generic serving backstops for category staples live in the same
-- DB store as the count/whole/part weights (#1382), NOT hardcoded
-- in unitToGrams.ts (Stephen, 2026-12-22: no hardcoded per-food
-- weights/scoop grams in code; weights move to a DB store seeded
-- from code tables). kind 'serving' keys carry "<name phrase>
-- <unit>" — "protein powder scoop" — and grams is the weight of
-- ONE such serving unit: a whey protein powder scoop is ~30 g (the
-- standard label serving: ~120 cal, ~24 g protein). Adding or
-- correcting a serving weight is a data operation on this table.
--
-- The kind check lists 'garnish' as well as 'serving' so this
-- migration composes with migration 047 (#1384) in either merge
-- order: whichever lands second keeps both kinds valid. Without
-- 'garnish' here, applying 046 on a database that already applied
-- 047 fails, because that database already holds 'garnish' rows
-- (#1399).

alter table count_item_reference_weights
  drop constraint if exists count_item_reference_weights_kind_check;

alter table count_item_reference_weights
  add constraint count_item_reference_weights_kind_check
  check (kind in ('count', 'whole', 'part', 'serving', 'garnish'));

insert into count_item_reference_weights
  (lookup_key, kind, grams, grams_small, grams_medium, grams_large)
values
  ('protein powder scoop', 'serving', 30, null, null, null),
  ('whey protein scoop', 'serving', 30, null, null, null)
on conflict (lookup_key, kind) do nothing;
