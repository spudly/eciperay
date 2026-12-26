import {queryKeys, useAuth} from '@eciperay/client';
import type {AdminUsersResponse} from '@eciperay/types';
import {AdminUsersPage} from '@spudly/ui/pages/eciperay/AdminUsersPage';
import type {AdminUsersUser} from '@spudly/ui/pages/eciperay/AdminUsersPage';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import React from 'react';

import {eciperay} from '../lib/api';

/**
 * Admin users screen (#978): the app counterpart of web's
 * AdminUsersHost — the same DS AdminUsersPage (design-system
 * #1136), fed from the same admin endpoints, registered in the
 * Profile stack for admins only (the TagsScreen pattern, #621).
 * The signed-in admin's own row is marked `isCurrentUser`, so
 * their Admin toggle renders disabled, reflecting the
 * server-side self-lockout rule. Toggle outcomes follow the DS
 * page's contract (#1118): resolving `false` renders its failure
 * toast and leaves the row unchanged; on success the cached list
 * is patched with the server-confirmed user.
 *
 * Deletion (#1052 tranche 2, design-system #1177): the page's
 * `onDeleteUser` is wired to `adminApi.deleteUser` with NO
 * `confirmRealContent` flag, exactly as in web's AdminUsersHost.
 * The DS contract carries a single confirmation (the
 * type-the-email + press-and-hold dialog) and cannot express a
 * second, inventory-informed confirmation, so the endpoint's
 * real-content semantics stand: an unflagged account holding
 * real content answers 409, nothing is deleted, the handler
 * resolves `false`, and the page shows its delete failure
 * toast — real content is never deleted on the strength of the
 * generic dialog alone. On success the deleted user is removed
 * from the cached list in place. The signed-in admin's own row
 * carries `canDelete: false`, so no delete action renders for
 * it (the server refuses self-delete regardless).
 */
export const AdminUsersScreen = (): React.JSX.Element => {
  const queryClient = useQueryClient();
  const {session} = useAuth();

  const {data: me} = useQuery({
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
  });

  const {data, isLoading, isError, refetch} = useQuery({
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
      role: 'admin' | 'qa';
      next: boolean;
    }) =>
      role === 'admin'
        ? eciperay.admin.setAdminRole(userId, next)
        : eciperay.admin.setQaRole(userId, next),
    onSuccess: result => {
      queryClient.setQueryData<AdminUsersResponse>(
        queryKeys.adminUsers(),
        current => {
          /* istanbul ignore next -- a toggle fires only on a row the users query rendered, so the cache entry always exists when a patch runs */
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
          /* istanbul ignore next -- a delete fires only on a row the users query rendered, so the cache entry always exists when a patch runs */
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

  const users: AdminUsersUser[] = (data?.users ?? []).map(user => ({
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    isAdmin: user.isAdmin,
    isQa: user.isInternalTest,
    ...(user.id === me?.id ? {isCurrentUser: true, canDelete: false} : {}),
  }));

  return (
    <AdminUsersPage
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
      onDeleteUser={async userId => {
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
      }}
    />
  );
};
