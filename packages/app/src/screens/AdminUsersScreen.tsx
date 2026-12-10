import {queryKeys, useAuth} from '@eciperay/client';
import type {AdminUsersResponse} from '@eciperay/types';
import {AdminUsersPage, type AdminUsersUser} from '@spudly/ui';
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
