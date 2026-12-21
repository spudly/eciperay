import {queryKeys, RouteErrorPage, useAuth} from '@eciperay/client';
import {
  QueryErrorResetBoundary,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense} from 'react';
import {Navigate, Outlet} from 'react-router-dom';

import {eciperay} from '../lib/api.js';

import {QueryErrorBoundary} from './QueryErrorBoundary.js';

/**
 * The admin verdict section (#1229 tranche 15): the guard's one
 * read, converted to `useSuspenseQuery`. The query is an ungated
 * read — the guard renders only for a navigation to an admin
 * route, so this component (a conditionally rendered child of the
 * route element) calls the hook unconditionally; the account-
 * scoped key is unchanged. A failure throws to the guard's
 * QueryErrorBoundary instead of the old `isError` branch.
 */
const AdminGuardContent = () => {
  const {session} = useAuth();
  const {data: me} = useSuspenseQuery({
    // Account-scoped key (#650 review): a shared QueryClient outlives
    // an account switch, so an unscoped key could render the previous
    // account's isAdmin.
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
  });

  if (!me?.isAdmin) {
    return (
      <Navigate
        to="/recipes"
        replace
      />
    );
  }

  return <Outlet />;
};

/**
 * Route guard for admin-only pages (#621): a non-admin who navigates directly
 * to an admin route is redirected to /recipes, matching the treatment other
 * unauthorized routes get. The server is the source of truth — isAdmin comes
 * from GET /auth/me, never a client-side comparison.
 */
export const AdminGuard = () => (
  <QueryErrorResetBoundary>
    {({reset}) => (
      <QueryErrorBoundary
        onReset={reset}
        fallback={() => (
          // A failed /auth/me is not a non-admin verdict (#650
          // review): show an explicit error instead of redirecting
          // an admin away as if the server had confirmed they are
          // not an admin. The error surface is the DS RouteErrorPage
          // (Stephen, 2026-11-21: app code never styles its own
          // panels — DS #119); RouteErrorPage has no retry action
          // yet, so the way forward is its home link until the DS
          // gap (design-system #765) adds an action slot — the
          // boundary's retry therefore goes unused here, exactly
          // as the old `isError` branch offered no retry.
          <RouteErrorPage
            variant="error"
            title="Something went wrong"
            message="Something went wrong loading your profile."
          />
        )}
      >
        {/* #667: no DS page/view exists on this guard route to
            carry a `loading` prop while /auth/me resolves — render
            nothing instead of the retired local spinner gate,
            exactly as the old `isLoading` branch did. */}
        <Suspense fallback={null}>
          <AdminGuardContent />
        </Suspense>
      </QueryErrorBoundary>
    )}
  </QueryErrorResetBoundary>
);
