-- Recipe yield text (#897): a version preserves the yield exactly as its
-- source stated it ("24 cookies", "1 loaf") alongside the numeric servings
-- count extracted from it, so display surfaces can show the stated yield
-- instead of relabeling every yield as servings. Existing rows have no
-- stated yield to recover, so the column stays null for them, which reads
-- as "no yield text" and falls back to the servings label.

alter table recipe_versions
  add column if not exists yield_text text;
