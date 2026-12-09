/**
 * Internal/test accounts (#969): a user flagged `users.is_internal_test`
 * (e.g. the shared QA account) must never own a public or unlisted
 * recipe — unlisted is reachable by anyone with the link, so it counts
 * as published for this rule. The flag lives on the user record, never
 * as a hardcoded email in visibility logic, so it can cover any future
 * test account. Every server write path that can set a recipe's
 * visibility consults this module (or the SQL equivalent in the create
 * path's provenance write).
 */
export const INTERNAL_TEST_VISIBILITY_ERROR =
  'Recipes owned by an internal test account must stay private';

/** A row loaded alongside a recipe's owner carries the owner's flag. */
export const isInternalTestOwner = (
  row: {owner_is_internal_test?: unknown} | undefined | null,
): boolean => row?.owner_is_internal_test === true;
