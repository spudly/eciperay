import {
  AdminUsersPage,
  queryKeys,
  useAuth,
  type AdminUsersPageProps,
  type AdminUsersRole,
  type AdminUsersUser,
} from '@eciperay/client';
import type {AdminUsersResponse} from '@eciperay/types';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense} from 'react';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

import {buildAdminNav} from './adminNav.js';

type AdminUsersHandlers = Pick<
  AdminUsersPageProps,
  'onDeleteUser' | 'onToggleRole'
>;

/**
 * The users section (#1229 tranche 3): the host's two reads — the
 * current user (for the own-row marking) and the users list —
 * converted to `useSuspenseQuery`. Both queries are ungated reads
 * and the `/admin/users` SSR loader prefetches the exact same keys,
 * so a server-rendered arrival settles from the dehydrated cache
 * without suspending; the AdminGuard above this host has already
 * settled the same current-user query before the host renders. A
 * failure throws to the section's QueryErrorBoundary in the host
 * instead of the old load-failed page state. Mutations stay in the
 * host (reads only convert); this component receives the toggle /
 * delete handlers as props and supplies the users.
 */
const AdminUsersContent = ({onDeleteUser, onToggleRole}: AdminUsersHandlers) => {
  const {session} = useAuth();

  const {data: me} = useSuspenseQuery({
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
  });

  const {data} = useSuspenseQuery({
    queryKey: queryKeys.adminUsers(),
    queryFn: () => eciperay.admin.users({pageSize: 1000}),
  });

  const users: AdminUsersUser[] = data.users.map(user => ({
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    isAdmin: user.isAdmin,
    isQa: user.isInternalTest,
    ...(user.id === me.id ? {isCurrentUser: true, canDelete: false} : {}),
  }));

  return (
    <AdminUsersPage
      adminNav={buildAdminNav('users')}
      users={users}
      loading={false}
      onToggleRole={onToggleRole}
      onDeleteUser={onDeleteUser}
    />
  );
};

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
 *
 * Deletion (#1052 tranche 2, design-system #1177): the page's
 * `onDeleteUser` is wired to `adminApi.deleteUser` with NO
 * `confirmRealContent` flag. The DS contract carries a single
 * confirmation (the type-the-email + press-and-hold dialog) and
 * cannot express a second, inventory-informed confirmation, so
 * the endpoint's real-content semantics stand: an unflagged
 * account holding real content answers 409, nothing is deleted,
 * the handler resolves `false`, and the page shows its delete
 * failure toast — real content is never deleted on the strength
 * of the generic dialog alone. On success the deleted user is
 * removed from the cached list in place, like the toggle patch.
 * The signed-in admin's own row carries `canDelete: false`, so
 * no delete action renders for it (the server refuses self-delete
 * regardless).
 */
export const AdminUsersHost = () => {
  const queryClient = useQueryClient();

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

  const deleteMutation = useMutation({
    mutationFn: (userId: string) => eciperay.admin.deleteUser(userId),
    onSuccess: result => {
      queryClient.setQueryData<AdminUsersResponse>(
        queryKeys.adminUsers(),
        current => {
          /* c8 ignore next 3 -- a delete fires only on a row the users query rendered, so the cache entry always exists when a patch runs */
          if (!current) {
            return current;
          }
          return {
            ...current,
            total: Math.max(0, current.total - 1),
            users: current.users.filter(user => user.id !== result.user.id),
          };
        },
      );
    },
  });

  const handlers: AdminUsersHandlers = {
    onToggleRole: async (userId, role, next) => {
      try {
        await toggleMutation.mutateAsync({userId, role, next});
        return true;
      } catch {
        return false;
      }
    },
    onDeleteUser: async userId => {
      try {
        await deleteMutation.mutateAsync(userId);
        return true;
      } catch {
        // Includes the endpoint's 409 real-content refusal: the
        // account was not deleted, so report failure (the DS
        // page renders its delete failure toast) rather than
        // retrying with confirmRealContent.
        return false;
      }
    },
  };

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => (
            <RouteErrorView
              isNotFound={false}
              action={{label: 'Try again', onPress: retry}}
            />
          )}
        >
          <Suspense
            fallback={
              <AdminUsersPage
                {...handlers}
                adminNav={buildAdminNav('users')}
                users={[]}
                loading
              />
            }
          >
            <AdminUsersContent {...handlers} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
