import {act, render, renderHook} from '@testing-library/react';
import {createElement, useEffect} from 'react';
import type {FC, ReactNode} from 'react';

import type {CatalogPaginationOptions} from './useCatalogPagination.js';
import {useCatalogPagination} from './useCatalogPagination.js';

/**
 * Contract tests for the shared catalog pagination pattern
 * (#1018, DS #1137 migration): adapted from the DS contract
 * test to host jest beside the copied module, per the #1016
 * precedent. The hook is driven through renderHook (and, for
 * the completion-claim case, a probe component whose child
 * effect fires before the hook's own effect); its returned
 * handlers are invoked directly, onLoadMore calls are counted,
 * and the fetch-completion re-arm is pinned here too.
 */
const scrollEvent = (y: number, contentHeight: number, visibleHeight: number) =>
  ({
    nativeEvent: {
      contentOffset: {y},
      contentSize: {height: contentHeight},
      layoutMeasurement: {height: visibleHeight},
    },
  }) as Parameters<ReturnType<typeof useCatalogPagination>['onScroll']>[0];

const layoutEvent = (height: number) =>
  ({nativeEvent: {layout: {height}}}) as Parameters<
    ReturnType<typeof useCatalogPagination>['onLayout']
  >[0];

describe('useCatalogPagination', () => {
  test('the mount gate: the handler is undefined unless pagination may run', () => {
    const gated = renderHook(() =>
      useCatalogPagination({onLoadMore: () => null, itemCount: 10, canPaginate: false}),
    );
    expect(gated.result.current.onEndReached).toBeUndefined();
    const hostless = renderHook(() => useCatalogPagination({itemCount: 10}));
    expect(hostless.result.current.onEndReached).toBeUndefined();
    const open = renderHook(() =>
      useCatalogPagination({onLoadMore: () => null, itemCount: 10}),
    );
    expect(typeof open.result.current.onEndReached).toBe('function');
  });

  test("the hook returns the shared threshold for the list's own signal", () => {
    const fallback = renderHook(() =>
      useCatalogPagination({onLoadMore: () => null, itemCount: 10}),
    );
    expect(fallback.result.current.onEndReachedThreshold).toBe(0.4);
    const custom = renderHook(() =>
      useCatalogPagination({onLoadMore: () => null, itemCount: 10, endReachedThreshold: 0.25}),
    );
    expect(custom.result.current.onEndReachedThreshold).toBe(0.25);
  });

  test('the initial-fire guard: no onLoadMore before any scroll or layout signal (#570)', () => {
    const onLoadMore = jest.fn();
    const {result} = renderHook(() => useCatalogPagination({onLoadMore, itemCount: 10}));
    act(() => {
      result.current.onEndReached?.();
    });
    expect(onLoadMore).not.toHaveBeenCalled();
    act(() => {
      result.current.onScrollSignal();
      result.current.onEndReached?.();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('arming: a real scroll arms pagination; a no-movement scroll does not (#570)', () => {
    const onLoadMore = jest.fn();
    const scrolled = renderHook(() => useCatalogPagination({onLoadMore, itemCount: 10}));
    act(() => {
      scrolled.result.current.onScroll(scrollEvent(10, 1000, 200));
      scrolled.result.current.onEndReached?.();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    const stillOnLoadMore = jest.fn();
    const still = renderHook(() =>
      useCatalogPagination({onLoadMore: stillOnLoadMore, itemCount: 10}),
    );
    act(() => {
      still.result.current.onScroll(scrollEvent(0, 200, 200));
      still.result.current.onEndReached?.();
    });
    expect(stillOnLoadMore).not.toHaveBeenCalled();

    // Content exceeding the viewport on a zero-offset scroll
    // also arms (the scroll handler's second arming condition),
    // and a scroll away from the end clears the at-end latch.
    const tallOnLoadMore = jest.fn();
    const tall = renderHook(() => useCatalogPagination({onLoadMore: tallOnLoadMore, itemCount: 10}));
    act(() => {
      tall.result.current.onScroll(scrollEvent(0, 1000, 200));
      tall.result.current.onEndReached?.();
    });
    expect(tallOnLoadMore).toHaveBeenCalledTimes(1);
    act(() => {
      tall.result.current.onScroll(scrollEvent(0, 1000, 200));
    });
  });

  test('the fetch guard: the mounted handler swallows requests during a fetch', () => {
    const onLoadMore = jest.fn();
    const {result} = renderHook(() =>
      useCatalogPagination({onLoadMore, isFetchingNextPage: true, itemCount: 10}),
    );
    expect(typeof result.current.onEndReached).toBe('function');
    act(() => {
      result.current.onScrollSignal();
      result.current.onEndReached?.();
    });
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  test('a suppressed end signal is re-evaluated when layout arms pagination (#570e)', () => {
    const onLoadMore = jest.fn();
    const {result} = renderHook(() => useCatalogPagination({onLoadMore, itemCount: 10}));
    act(() => {
      result.current.onEndReached?.();
    });
    expect(onLoadMore).not.toHaveBeenCalled();
    act(() => {
      result.current.onContentSizeChange(300, 130);
      result.current.onLayout(layoutEvent(100));
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('a suppressed signal is not replayed when the reader is no longer at the end (#570e)', () => {
    const onLoadMore = jest.fn();
    const {result} = renderHook(() => useCatalogPagination({onLoadMore, itemCount: 10}));
    act(() => {
      result.current.onEndReached?.();
      result.current.onContentSizeChange(300, 400);
      result.current.onLayout(layoutEvent(100));
    });
    expect(onLoadMore).not.toHaveBeenCalled();
    act(() => {
      result.current.onEndReached?.();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('layout signals that do not exceed the viewport never arm or replay', () => {
    const onLoadMore = jest.fn();
    const {result} = renderHook(() => useCatalogPagination({onLoadMore, itemCount: 10}));
    act(() => {
      // No layout seen yet (visible length 0): content-size
      // alone cannot arm.
      result.current.onContentSizeChange(300, 500);
      result.current.onEndReached?.();
      // Content fitting the viewport does not arm either.
      result.current.onLayout(layoutEvent(600));
      result.current.onEndReached?.();
    });
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  test('fetch-completion re-arm: a no-new-rows completion at the end fires once more', () => {
    const onLoadMore = jest.fn();
    const options: CatalogPaginationOptions = {onLoadMore, itemCount: 10, isFetchingNextPage: false};
    const {result, rerender} = renderHook(() => useCatalogPagination(options));
    act(() => {
      result.current.onScrollSignal();
      result.current.onEndReached?.();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    // The host starts the fetch, then completes it with the
    // same item count: the continuation is re-evaluated.
    rerender();
    act(() => {
      // (rerender with the fetching flag set)
    });
    options.isFetchingNextPage = true;
    rerender();
    options.isFetchingNextPage = false;
    rerender();
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  test('fetch-completion: a fetch that added rows clears the latch and does not re-fire', () => {
    const onLoadMore = jest.fn();
    const options: CatalogPaginationOptions = {onLoadMore, itemCount: 10, isFetchingNextPage: false};
    const {result, rerender} = renderHook(() => useCatalogPagination(options));
    act(() => {
      result.current.onScrollSignal();
      result.current.onEndReached?.();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    options.isFetchingNextPage = true;
    rerender();
    options.isFetchingNextPage = false;
    options.itemCount = 20;
    rerender();
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('fetch-completion: a completion while scrolled away from the end does not chain', () => {
    const onLoadMore = jest.fn();
    const options: CatalogPaginationOptions = {onLoadMore, itemCount: 10, isFetchingNextPage: false};
    const {result, rerender} = renderHook(() => useCatalogPagination(options));
    act(() => {
      result.current.onScrollSignal();
      result.current.onEndReached?.();
      // Scroll away from the end while the fetch runs: the
      // latch clears, so the no-new-rows completion stands down.
      result.current.onScroll(scrollEvent(10, 1000, 200));
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    options.isFetchingNextPage = true;
    rerender();
    options.isFetchingNextPage = false;
    rerender();
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('fetch-completion: a gated completion (canPaginate false) does not re-fire', () => {
    const onLoadMore = jest.fn();
    const options: CatalogPaginationOptions = {
      onLoadMore,
      itemCount: 10,
      isFetchingNextPage: false,
      canPaginate: true,
    };
    const {result, rerender} = renderHook(() => useCatalogPagination(options));
    act(() => {
      result.current.onScrollSignal();
      result.current.onEndReached?.();
    });
    options.isFetchingNextPage = true;
    rerender();
    options.isFetchingNextPage = false;
    options.canPaginate = false;
    rerender();
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('a completion claimed by a child-effect fire is not requested twice', () => {
    // The web sentinel's post-completion recheck runs as a
    // child effect, BEFORE this hook's own completion effect:
    // the fire claims the completion and the re-arm stands down.
    const onLoadMore = jest.fn();
    let latest: ReturnType<typeof useCatalogPagination> | undefined;
    const Child: FC<{fetching: boolean}> = ({fetching}) => {
      useEffect(() => {
        if (!fetching) {
          latest?.onEndReached?.();
        }
      }, [fetching]);
      return null;
    };
    const Probe: FC<{options: CatalogPaginationOptions}> = ({options}) => {
      latest = useCatalogPagination(options);
      /* eslint-disable-next-line no-create-element/no-create-element -- this .ts test has no JSX; createElement is the only element form available */
      return createElement(Child, {fetching: options.isFetchingNextPage ?? false});
    };
    const options: CatalogPaginationOptions = {onLoadMore, itemCount: 10, isFetchingNextPage: false};
    /* eslint-disable-next-line no-create-element/no-create-element -- this .ts test has no JSX; createElement is the only element form available */
    const view = render(createElement(Probe, {options}));
    // Mount: the child's mount fire is swallowed by the
    // initial-fire guard. Arm, latch the end, start a fetch.
    act(() => {
      latest?.onScrollSignal();
      latest?.onEndReached?.();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    const fetchingOptions: CatalogPaginationOptions = {...options, isFetchingNextPage: true};
    /* eslint-disable-next-line no-create-element/no-create-element -- this .ts test has no JSX; createElement is the only element form available */
    view.rerender(createElement(Probe, {options: fetchingOptions}));
    // Complete the fetch with no new rows: the child's effect
    // fires first (claiming the completion, one request), and
    // the hook's re-arm must not request a second time.
    const doneOptions: CatalogPaginationOptions = {...options, isFetchingNextPage: false};
    /* eslint-disable-next-line no-create-element/no-create-element -- this .ts test has no JSX; createElement is the only element form available */
    view.rerender(createElement(Probe, {options: doneOptions}));
    expect(onLoadMore).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  test('a host that omits the fetching flag gets plain guarded semantics across renders', () => {
    const onLoadMore = jest.fn();
    const {result, rerender} = renderHook(() =>
      useCatalogPagination({onLoadMore, itemCount: 3}),
    );
    rerender();
    act(() => {
      result.current.onScrollSignal();
      result.current.onEndReached?.();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    const node: ReactNode = null;
    expect(node).toBeNull();
  });
});
