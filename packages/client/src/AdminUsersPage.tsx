import {
  AdminUsersPage as AdminUsersPageView,
  type AdminUsersPageProps,
} from '@spudly/ui';

// Only the types a host module actually consumes are re-exported
// here (the web/app hosts and the story fixtures); the rest of the
// DS page's types stay importable from @spudly/ui directly.
export type {
  AdminUsersPageProps,
  AdminUsersRole,
  AdminUsersUser,
} from '@spudly/ui';

/**
 * AdminUsersPage (#978, design-system #1136): the admin user
 * management page, hosted in @eciperay/client (the shared package
 * both hosts already depend on, the #1033 pattern) so web's
 * AdminUsersHost and the app's AdminUsersScreen render this host
 * module instead of importing the page from @spudly/ui directly.
 *
 * This host page follows the repo's established pattern for DS
 * pages (see AdminDataQualityPage, #993): @spudly/ui exports pages
 * only from its root, and the DS page's widgets live at internal
 * DS paths, so this host copy delegates to the DS-exported
 * AdminUsersPage view, passing the host-composed users, admin nav,
 * and the role-toggle callback straight through. Behavior —
 * search, pagination, the per-toggle spinner, and the success /
 * failure toasts (design-system #1118 pattern) — is exactly the
 * DS page's.
 */
export function AdminUsersPage(props: AdminUsersPageProps) {
  return <AdminUsersPageView {...props} />;
}
