/**
 * Admin user management (#978): one user row in the admin Users
 * list, in the shape the DS AdminUsersPage (design-system #1136)
 * consumes — the page's `AdminUsersUser` carries the same fields
 * under the same names, plus the host-only `isCurrentUser` marker
 * the host derives from the signed-in admin's own id.
 */
export type AdminUser = {
  id: string;
  email: string;
  displayName: string | null;
  /** The `users.is_admin` flag (#621). */
  isAdmin: boolean;
  /** The `users.is_internal_test` flag (#969): the QA role. */
  isInternalTest: boolean;
};

/**
 * GET /admin/users (#978): one page of users plus the total count
 * of users matching the search, so callers can page through the
 * full result set. `page` is 1-based.
 */
export type AdminUsersResponse = {
  users: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
};

/** Result of one admin role toggle on one user (#978). */
export type AdminUserRoleResult = {
  user: AdminUser;
};

/**
 * Owned-data inventory for an admin user deletion (#1052): counts of
 * the rows that deleting the users row cascades away. Share grants
 * given are grants on the target's recipes (held by recipients);
 * share grants received are grants the target holds on others'
 * recipes. Family grants are counted in both directions.
 */
export type AdminUserOwnedData = {
  recipes: number;
  meals: number;
  mealPlans: number;
  shareGrantsGiven: number;
  shareGrantsReceived: number;
  familyGrantsGiven: number;
  familyGrantsReceived: number;
};

/**
 * Result of an admin user deletion (#1052), also the body of the
 * 409 response when an unflagged account holding real content is
 * not confirmed: `user` is the target as it was before deletion,
 * `ownedData` is its inventory, and `flaggedRealContent` reports
 * whether the account was flagged as holding real content.
 */
export type AdminUserDeleteResult = {
  user: AdminUser;
  ownedData: AdminUserOwnedData;
  flaggedRealContent: boolean;
};
