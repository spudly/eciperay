import {
  AdminUsersPage,
  queryKeys,
  useAuth,
  type AdminUsersRole,
  type AdminUsersUser,
} from '@eciperay/client';
import type {AdminUsersResponse} from '@eciperay/types';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import {eciperay} from '../lib/api.js';

import {buildAdminNav} from './adminNav.js';

/**
 * Admin users host (#978): feeds the @eciperay/client
 * AdminUsersPage (design-system #1136) the user list from
 * `adminApi.users` and wires its role-toggle callback to the
 * role endpoints. The DS page runs its own search and pagination
 * over the supplied list, so the host fetches one large page (the
 * server caps pageSize at 1000) — the endpoint's search /
 * pagination parameters remain available to any caller that
 * pages server-side.
 *
 * The signed-in admin's own row is marked `isCurrentUser` (from
 * /auth/me, the AdminGuard pattern), which renders their own
 * Admin toggle disabled — the visible reflection of the
 * server-side self-lockout rule, which refuses the request even
 * if a client sends it.
 *
 * Toggle outcomes follow the DS page's contract (design-system
 * #1118): the handler resolves `true`/`false` from the mutation,
 * the page shows its spinner in the control while saving and a
 * toast on success or failure, and a failed toggle leaves the row
 * unchanged — the cache is patched with the server-confirmed user
 * on success only (#960 pattern), with no list refetch.
 */
export const AdminUsersHost = () => {
  const queryClient = useQueryClient();
  const {session} = useAuth();

  const {data: me} = useQuery({
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
  });

  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.adminUsers(),
    queryFn: () => eciperay.admin.users({pageSize: 1000}),
  });

  const toggleMutation = useMutation({
    mutationFn: ({
      userId,
      role,
      next,
    }: {
      userId: string;
      role: AdminUsersRole;
      next: boolean;
    }) =>
      role === 'admin'
        ? eciperay.admin.setAdminRole(userId, next)
        : eciperay.admin.setQaRole(userId, next),
    onSuccess: result => {
      queryClient.setQueryData<AdminUsersResponse>(
        queryKeys.adminUsers(),
        current => {
          /* c8 ignore next 3 -- a toggle fires only on a row the users query rendered, so the cache entry always exists when a patch runs */
          if (!current) {
            return current;
          }
          return {
            ...current,
            users: current.users.map(user =>
              user.id === result.user.id ? result.user : user,
            ),
          };
        },
      );
    },
  });

  const users: AdminUsersUser[] = (data?.users ?? []).map(user => ({
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    isAdmin: user.isAdmin,
    isQa: user.isInternalTest,
    ...(user.id === me?.id ? {isCurrentUser: true} : {}),
  }));

  return (
    <AdminUsersPage
      adminNav={buildAdminNav('users')}
      users={users}
      loading={isLoading}
      loadFailed={isError}
      onRetry={() => {
        void refetch();
      }}
      onToggleRole={async (userId, role, next) => {
        try {
          await toggleMutation.mutateAsync({userId, role, next});
          return true;
        } catch {
          return false;
        }
      }}
    />
  );
};
