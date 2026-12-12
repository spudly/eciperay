-- Persisted reworded state for recipe instructions (#1081 final tranche).
--
-- Stephen's decision (2026-12-10): whether a recipe's instructions
-- have been reworded — collective references rewritten to name the
-- ingredients explicitly by the consolidated linking pass — is
-- tracked state, not a transient import-time boolean. This record is
-- what the #609 public-visibility rules consume alongside provenance:
-- a non-original recipe is public-safe only when its instructions
-- have been reworded.
--
-- Set when a rewording is accepted/applied (editor acceptance, the
-- DQ admin direct-apply, or a successful import-time reword), and
-- cleared when the instructions are subsequently edited by hand.
-- Nullable: null means the instructions have never been reworded
-- (or were hand-edited since). No backfill — legacy rows keep null
-- until a rewording lands.

alter table recipes
  add column if not exists instructions_reworded_at timestamptz;
