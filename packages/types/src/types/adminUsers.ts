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
