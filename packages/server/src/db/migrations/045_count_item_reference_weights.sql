-- Count/whole-item reference weights (#1382, rescoped 2026-12-22).
--
-- Per-food reference weights live in the database, stored with the
-- food data, NOT hardcoded in unitToGrams.ts: adding or correcting a
-- food's reference weight is a data operation (insert/update a row
-- here), never a code change. Seeded from the code tables this
-- replaces: the #1276 egg count weight, the #1354 whole fruit /
-- vegetable table, and the values PR #1387 added for #1382
-- (blueberry ~1.5 g, sandwich cookie ~11 g, lemon slice ~7 g).
--
-- kind: 'count' = grams for one count unit named by the key;
-- 'whole' = grams for one whole item (size columns carry the
-- small/medium/large reference portions); 'part' = grams for one
-- named part of an item ("lemon slice"), consulted before 'whole'
-- so a part is never priced as the whole item.
create table if not exists count_item_reference_weights (
  lookup_key   text not null,
  kind         text not null check (kind in ('count', 'whole', 'part')),
  grams        double precision not null check (grams > 0),
  grams_small  double precision check (grams_small is null or grams_small > 0),
  grams_medium double precision check (grams_medium is null or grams_medium > 0),
  grams_large  double precision check (grams_large is null or grams_large > 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (lookup_key, kind)
);

insert into count_item_reference_weights
  (lookup_key, kind, grams, grams_small, grams_medium, grams_large)
values
  ('apple', 'whole', 182, 149, 182, 223),
  ('avocado', 'whole', 150, 130, 150, 200),
  ('banana', 'whole', 118, 101, 118, 136),
  ('beet', 'whole', 82, null, null, null),
  ('bell pepper', 'whole', 119, null, 119, 164),
  ('blueberry', 'whole', 1.5, null, null, null),
  ('cantaloupe', 'whole', 552, null, null, null),
  ('carrot', 'whole', 61, null, 61, 72),
  ('clementine', 'whole', 74, null, null, null),
  ('cookie', 'whole', 11, null, null, null),
  ('corn', 'whole', 90, 73, 90, 118),
  ('cucumber', 'whole', 301, null, 201, 301),
  ('eggplant', 'whole', 458, null, null, null),
  ('golden oreo', 'whole', 11, null, null, null),
  ('grapefruit', 'whole', 246, 200, 246, 308),
  ('kiwi', 'whole', 69, null, null, null),
  ('kiwifruit', 'whole', 69, null, null, null),
  ('lemon', 'whole', 58, null, 58, 84),
  ('lime', 'whole', 67, null, null, null),
  ('mango', 'whole', 336, null, null, null),
  ('nectarine', 'whole', 142, 129, 142, 156),
  ('onion', 'whole', 110, 70, 110, 150),
  ('oreo', 'whole', 11, null, null, null),
  ('orange', 'whole', 140, 96, 140, 184),
  ('peach', 'whole', 150, 130, 150, 175),
  ('pear', 'whole', 178, 148, 178, 230),
  ('pepper', 'whole', 119, null, 119, 164),
  ('plum', 'whole', 66, null, null, null),
  ('potato', 'whole', 173, 148, 173, 299),
  ('sandwich cookie', 'whole', 11, null, null, null),
  ('strawberry', 'whole', 12, null, 12, 18),
  ('sweet potato', 'whole', 130, null, 130, 180),
  ('tangerine', 'whole', 88, null, null, null),
  ('tomato', 'whole', 123, 91, 123, 182),
  ('zucchini', 'whole', 196, 118, 196, 323),
  ('egg', 'count', 50, null, null, null),
  ('lemon slice', 'part', 7, null, null, null)
on conflict (lookup_key, kind) do nothing;
