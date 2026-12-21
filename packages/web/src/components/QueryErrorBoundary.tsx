/* eslint-disable no-restricted-syntax -- React error boundaries require a class component */
import React from 'react';

export type QueryErrorBoundaryProps = {
  /** Content rendered inside the boundary; replaced by the fallback when a descendant throws. */
  children: React.ReactNode;
  /**
   * Rendered instead of the children after the boundary catches an
   * error (a suspense query's thrown failure, #1229). Receives the
   * retry that clears the caught error and remounts the children,
   * and the caught error itself — hosts that render an error prop
   * use the error that actually tripped the boundary rather than
   * re-reading it from the query cache, whose entry can already be
   * gone (or never have held this throw) by fallback time.
   */
  fallback: (retry: () => void, error: Error) => React.ReactNode;
  /**
   * Called on retry, before the children remount. Hosts pass
   * `QueryErrorResetBoundary`'s reset so the failed query is cleared
   * and refetches on remount instead of re-throwing its cached error.
   */
  onReset?: () => void;
};

type QueryErrorBoundaryState = {error: Error | null};

/**
 * The per-section error boundary for suspense-converted hosts
 * (#1229): a `useSuspenseQuery` failure throws to the nearest
 * boundary, so each converted data section carries one of these —
 * never a single page-level boundary — and its fallback offers the
 * retry that resets the query and remounts the section.
 */
export class QueryErrorBoundary extends React.Component<
  QueryErrorBoundaryProps,
  QueryErrorBoundaryState
> {
  override state: QueryErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): QueryErrorBoundaryState {
    return {error};
  }

  private readonly retry = () => {
    this.props.onReset?.();
    this.setState({error: null});
  };

  override render() {
    if (this.state.error) {
      return this.props.fallback(this.retry, this.state.error);
    }
    return this.props.children;
  }
}
