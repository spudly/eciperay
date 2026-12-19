import {
  queryKeys,
  readShoppingListCheckedKeys,
  ShoppingListPage as ShoppingListPageView,
  shoppingListCheckedStorageKey,
  useAuth,
  writeShoppingListCheckedKeys,
} from '@eciperay/client';
import {
  QueryErrorResetBoundary,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {useParams} from 'react-router-dom';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

/* c8 ignore next -- the loading and no-planId views render no checkable rows (skeleton rows / the empty state), so this noop toggle never fires */
const noopToggleLine = () => undefined;

type ContentProps = {
  planId: string;
  userId: string;
  // The shopping-list query's dataUpdateCount when the page (outer
  // component) first mounted. Pruning keys off the count rising above
  // this baseline — see the pruning effect below.
  initialDataUpdateCount: number;
};

const ShoppingListPageContent = ({
  planId,
  userId,
  initialDataUpdateCount,
}: ContentProps) => {
  // Checked-off items persist across reload / navigation (#323): the
  // initial set is restored from localStorage (keyed by user + plan, see
  // @eciperay/client shoppingListChecked) and every toggle writes back.
  const [checkedKeys, setCheckedKeys] = useState<Set<string>>(() =>
    readShoppingListCheckedKeys(userId, planId),
  );
  // True once a write has failed (storage unavailable): later toggles then
  // keep basing themselves on the in-memory set, which holds checks that
  // never reached storage, instead of re-reading the stale stored set.
  const writeFailedRef = useRef(false);
  const persist = useCallback(
    (keys: ReadonlySet<string>) => {
      writeFailedRef.current = !writeShoppingListCheckedKeys(
        userId,
        planId,
        keys,
      );
    },
    [userId, planId],
  );

  // The page's one read, converted to `useSuspenseQuery` (#1229
  // tranche 2). The old `enabled: planId.length > 0` gate is
  // restructured, not swapped: the host renders this content
  // component only when the route carries a planId (a conditionally
  // rendered child), so the hook itself is ungated. The
  // shopping-list SSR loader prefetches the same key, so a
  // server-rendered arrival settles from the dehydrated cache
  // without suspending, and a failure throws to the section's
  // QueryErrorBoundary in the host.
  const {data, dataUpdatedAt} = useSuspenseQuery({
    queryKey: queryKeys.mealPlanShoppingList(planId),
    queryFn: () => eciperay.mealPlans.shoppingList(planId),
  });
  const lines = data;

  const checkedKeysRef = useRef(checkedKeys);
  // Synced in an effect (not during render, which React may discard or
  // replay). Declared before the pruning effect below, so the ref is
  // current when pruning runs — effects run in declaration order.
  useEffect(() => {
    checkedKeysRef.current = checkedKeys;
  }, [checkedKeys]);
  const lastPrunedAtRef = useRef<number | null>(null);

  // When a fresh list arrives, drop stored checks for lines that are no
  // longer on it (the plan changed since they were checked), so a stale
  // check cannot silently resurrect if the ingredient returns later.
  // Pruning is keyed to the list response (dataUpdatedAt), never to
  // checkedKeys changes, and it prunes the latest stored set rather than
  // this tab's snapshot:
  // - a remount can serve a cached list that predates checks another tab
  //   just stored for newer lines — no fetch after mount, no prune;
  // - a toggle adopts the latest stored set into state — that must not
  //   re-trigger pruning against this tab's possibly older list;
  // - another tab may have stored a valid check for a line on the fresh
  //   list after this tab restored its snapshot — pruning the snapshot
  //   would delete it.
  // "A fetch happened since the page mounted" is read off the query's
  // dataUpdateCount against the baseline the outer component captured at
  // page mount, NOT useQuery's isFetchedAfterMount: that flag is computed
  // per query observer, and this content remounts when the auth-settled
  // storage key changes — if the first mount's fetch landed before the
  // remount, the new observer's initial state already contains the data,
  // isFetchedAfterMount stays false, and pruning never runs (this broke
  // under Node 26, where the fetch reliably wins that race).
  const queryClient = useQueryClient();
  useEffect(() => {
    /* c8 ignore next 3 -- the effect's deps derive from this query, so its state always exists when the effect runs; the fallback is defensive only */
    const dataUpdateCount =
      queryClient.getQueryState(queryKeys.mealPlanShoppingList(planId))
        ?.dataUpdateCount ?? 0;
    if (
      dataUpdateCount <= initialDataUpdateCount ||
      lastPrunedAtRef.current === dataUpdatedAt
    ) {
      return;
    }
    lastPrunedAtRef.current = dataUpdatedAt;
    const lineKeys = new Set(data.map(line => line.key));
    const source = writeFailedRef.current
      ? checkedKeysRef.current
      : readShoppingListCheckedKeys(userId, planId);
    const pruned = new Set([...source].filter(key => lineKeys.has(key)));
    if (pruned.size !== source.size) {
      persist(pruned);
    }
    const current = checkedKeysRef.current;
    if (
      pruned.size !== current.size ||
      [...pruned].some(key => !current.has(key))
    ) {
      setCheckedKeys(pruned);
    }
  }, [
    data,
    dataUpdatedAt,
    initialDataUpdateCount,
    queryClient,
    persist,
    userId,
    planId,
  ]);

  return (
    <ShoppingListPageView
      loading={false}
      lines={lines.map(line => ({
        key: line.key,
        name: line.name,
        quantityLabel:
          line.quantity === null
            ? null
            : `${line.quantity}${line.unit ? ` ${line.unit}` : ''}`,
        isOptional: line.isOptional,
        isChecked: checkedKeys.has(line.key),
      }))}
      onToggleLine={key => {
        // Base the write on the latest stored set so a check saved by
        // another tab since this page loaded is not clobbered; the clicked
        // key's new value still comes from what this page displays. If a
        // previous write failed, the stored set is stale by definition —
        // fall back to the in-memory set, which holds those unsaved checks.
        const base = writeFailedRef.current
          ? checkedKeys
          : readShoppingListCheckedKeys(userId, planId);
        const next = new Set(base);
        if (checkedKeys.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        setCheckedKeys(next);
        persist(next);
      }}
    />
  );
};

export const ShoppingListPage = () => {
  const {planId = ''} = useParams();
  const {session: authSession} = useAuth();
  const userId = authSession?.user.id ?? 'anonymous';
  // Keyed by the storage key (the GenerateAiPage pattern): the key gains
  // its account segment when auth resolves, and the content's restored
  // state is bound to the key it first saw — a remount under the settled
  // key keeps every read and write on the same key. (In production
  // AuthGuard settles auth before this page renders, so the key is stable
  // from the first render.)
  const storageKey = shoppingListCheckedStorageKey(userId, planId);
  // Captured by the OUTER component, which does not remount when the
  // storage key settles: the baseline must predate any fetch the first
  // content mount starts, even if that mount is replaced before the
  // fetch lands. Rebased if the route's plan changes under a mounted
  // page. The capture lives in a ref, not render-phase state (#1229
  // tranche 2): under Suspense, the render that first sees a new
  // planId suspends in the content below and is discarded and
  // replayed once the fetch lands — a render-phase setState replays
  // with it and would capture the POST-fetch count as the baseline
  // (the new plan's first fetch would never count as a fetch, and
  // its stale checks would never prune). A ref write from that first
  // render survives on this outer instance, which never unmounts
  // across the replay, and the planId guard keeps the replay from
  // overwriting it.
  const queryClient = useQueryClient();
  const baselineRef = useRef<{planId: string; count: number} | null>(null);
  if (!baselineRef.current || baselineRef.current.planId !== planId) {
    baselineRef.current = {
      planId,
      count:
        queryClient.getQueryState(queryKeys.mealPlanShoppingList(planId))
          ?.dataUpdateCount ?? 0,
    };
  }
  const baseline = baselineRef.current;
  // No planId, no read: the old query's `enabled` gate rendered
  // the empty list view, and the restructured form keeps that —
  // the suspense content below is rendered only with a planId
  // (#1229 constraint: no gated suspense queries).
  if (planId.length === 0) {
    return (
      <ShoppingListPageView loading={false} lines={[]} onToggleLine={noopToggleLine} />
    );
  }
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
              <ShoppingListPageView
                loading
                lines={[]}
                onToggleLine={noopToggleLine}
              />
            }
          >
            <ShoppingListPageContent
              key={storageKey}
              planId={planId}
              userId={userId}
              initialDataUpdateCount={baseline.count}
            />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
