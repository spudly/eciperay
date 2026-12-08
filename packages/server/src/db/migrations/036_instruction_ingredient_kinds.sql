-- Instruction sections, ingredient groups, and step names (#896 tranche 1):
-- both flat lists gain heading rows — a `kind` discriminator on the existing
-- ordered row, following the #643 precedent of extending the flat row and
-- keeping the list canonical. A heading row carries its text in the existing
-- text column (instructions.body / ingredients.name) and nulls/empties
-- everything else. Instructions also gain `title` for a step's name
-- (schema.org HowToStep.name), independent of grouping.
--
-- No backfill: the defaults make every existing row a plain step/ingredient
-- with no title, so flat recipes are unaffected by construction. The next
-- free number is 036 — 035 is taken by the (still-open) provenance-author
-- migration on PR #906, so this migration deliberately skips ahead to avoid
-- a numbering collision when both land.

alter table instructions
  add column if not exists kind text not null default 'step',
  add column if not exists title text,
  add constraint instructions_kind_check
    check (kind in ('step', 'heading'));

alter table ingredients
  add column if not exists kind text not null default 'ingredient',
  add constraint ingredients_kind_check
    check (kind in ('ingredient', 'heading'));
