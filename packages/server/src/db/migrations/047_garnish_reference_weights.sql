-- Garnish default quantities (#1384).
--
-- The standard amounts for quantity-less garnish lines live in the
-- same DB store as the count/whole/part weights (#1382), NOT
-- hardcoded in garnishDefaults.ts (Stephen, 2026-12-22: no hardcoded
-- per-food weights/default quantities in code; weights move to a
-- DB store seeded from code tables). kind 'garnish' keys name the
-- garnish class the code classifies a line into — 'zest', 'icing',
-- 'sprinkles', 'citrus slice', or the generic 'garnish' — and grams
-- is the standard amount for one such line: zest ~2 g (about a
-- teaspoon), an icing/frosting drizzle ~5 g, sprinkles ~2 g, a
-- citrus slice/wedge ~7 g, any other garnish ~2 g. Adding or
-- correcting a garnish default is a data operation on this table.
--
-- The kind check lists 'serving' as well as 'garnish' so this
-- migration composes with migration 046 (#1383) in either merge
-- order: whichever lands second keeps both kinds valid.

alter table count_item_reference_weights
  drop constraint if exists count_item_reference_weights_kind_check;

alter table count_item_reference_weights
  add constraint count_item_reference_weights_kind_check
  check (kind in ('count', 'whole', 'part', 'serving', 'garnish'));

insert into count_item_reference_weights
  (lookup_key, kind, grams, grams_small, grams_medium, grams_large)
values
  ('zest', 'garnish', 2, null, null, null),
  ('icing', 'garnish', 5, null, null, null),
  ('sprinkles', 'garnish', 2, null, null, null),
  ('citrus slice', 'garnish', 7, null, null, null),
  ('garnish', 'garnish', 2, null, null, null)
on conflict (lookup_key, kind) do nothing;
