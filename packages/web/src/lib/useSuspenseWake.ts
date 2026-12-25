import {hashKey, useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState} from 'react';

/**
 * Wake-up for a suspense layer (#1229): a `useSuspenseQuery` content
 * component that suspends before it ever commits has no live query
 * observer — its subscription effect never ran — so when its fetch
 * settles in the cache there is no observer to notify and React's
 * suspense ping can be lost, most reliably when the component sits
 * under an ancestor boundary that hid it mid-flight (a session
 * arriving, a displayed-version change): every query in the stack
 * reports settled while the page stays on its loading fallback
 * until some unrelated rerender retries it. A plain rerender of
 * the layer does not retry it either — the layer's `children`
 * element is the identical object its parent created, so React
 * bails out on the suspended subtree.
 *
 * The layer above the boundary never suspends, so it holds this
 * subscription instead: the query's first successful settle for
 * the layer's key returns a new wake key, and the layer keys its
 * Suspense boundary by it. The remounted boundary renders its
 * content fresh, and the content reads its settled cache entry
 * synchronously. Only the first success counts — later background
 * refetches of the same key (the #879 image poll) must not remount
 * the section and drop the state below it. Most layers need no
 * error wake — a rejected suspense fetch throws synchronously on
 * React's retry render and the layer's error boundary catches it —
 * but a layer whose error fallback must settle a decision below it
 * (the public layer) opts in with `wakeOnError`, because that
 * retry render is exactly the one the lost ping drops.
 */
export const useSuspenseWake = (
  queryKey: readonly unknown[] | undefined,
  wakeOnError = false,
): number => {
  const queryClient = useQueryClient();
  const [wakeKey, setWakeKey] = useState(0);
  const wokenHashRef = useRef<string | null>(null);
  const keyHash = queryKey ? hashKey(queryKey) : null;
  useEffect(() => {
    if (!keyHash) {
      return undefined;
    }
    const wake = () => {
      if (wokenHashRef.current !== keyHash) {
        wokenHashRef.current = keyHash;
        setWakeKey(key => key + 1);
      }
    };
    const unsubscribe = queryClient.getQueryCache().subscribe(event => {
      if (
        event.type === 'updated' &&
        event.query.queryHash === keyHash &&
        (event.query.state.status === 'success' ||
          (wakeOnError && event.query.state.status === 'error'))
      ) {
        wake();
      }
    });
    // The fetch may have settled before this effect subscribed —
    // a fast cache/MSW response can land while the suspended
    // boundary is still committing, and then no further 'updated'
    // event ever fires for that settle, so the wake above would
    // never come and the layer would stay on its fallback. Check
    // the cache's current state for the key on subscribe as well.
    // Look the settled query up by its hash: this effect only runs
    // when keyHash is non-null, which requires a defined queryKey,
    // and the hash identifies that key's query exactly.
    const settled = queryClient
      .getQueryCache()
      .findAll({queryHash: keyHash})
      .find(query => query.queryHash === keyHash);
    if (
      settled &&
      (settled.state.status === 'success' ||
        (wakeOnError && settled.state.status === 'error'))
    ) {
      wake();
    }
    return unsubscribe;
  }, [queryClient, keyHash]);
  return wakeKey;
};
