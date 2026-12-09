-- Internal/test account flag (#969): recipes owned by an internal/test
-- account (e.g. the shared QA account) must NEVER be public. Option like
-- #621's is_admin: a users.is_internal_test boolean defines the account
-- class, NOT a hardcoded email in visibility logic. Existing users
-- default to non-test; flag an account with a manual update, e.g.
--   update users set is_internal_test = true where email = '<qa email>';
-- Enforcement lives in the server write paths (recipe create/import,
-- the sharing endpoint, admin make-public); this migration only adds
-- the flag and sweeps recipes already owned by flagged accounts.

alter table users
  add column if not exists is_internal_test boolean not null default false;

-- One-time sweep (#969): any recipe a flagged account already owns in a
-- published state goes private, and its link access is revoked exactly
-- like a visibility reset to private (share-token hash cleared, issued
-- tokens and recipient grants removed).
update recipes
  set visibility = 'private', share_token_hash = null
  where visibility <> 'private'
    and user_id in (select id from users where is_internal_test);

delete from recipe_share_tokens
  where recipe_id in (
    select id from recipes
    where user_id in (select id from users where is_internal_test)
  );

delete from recipe_share_grants
  where recipe_id in (
    select id from recipes
    where user_id in (select id from users where is_internal_test)
  );
