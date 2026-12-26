import type {FC} from 'react';
import {AdminUsersPage as AdminUsersPageView} from '@spudly/ui/pages/eciperay/AdminUsersPage';
import type {AdminUsersPageProps} from '@spudly/ui/pages/eciperay/AdminUsersPage';

// Only the types a host module actually consumes are re-exported
// here (the web/app hosts and the story fixtures); the rest of the
// DS page's types stay importable from @spudly/ui directly.
export type {AdminUsersPageProps, AdminUsersRole, AdminUsersUser} from '@spudly/ui/pages/eciperay/AdminUsersPage';

/**
 * AdminUsersPage (#978, design-system #1136): the admin user management
 * page, hosted in @eciperay/client (the #1033 pattern) so web's
 * AdminUsersHost and the app's AdminUsersScreen render this host module
 * instead of importing the page from @spudly/ui directly. It delegates to
 * the DS-exported AdminUsersPage view, passing the host-composed users,
 * admin nav, and role-toggle callback straight through. Behavior —
 * search, pagination, per-toggle spinner, success/failure toasts
 * (design-system #1118 pattern) — is exactly the DS page's.
 */
export const AdminUsersPage: FC<AdminUsersPageProps> = (props) => {
  return <AdminUsersPageView {...props} />;
};
