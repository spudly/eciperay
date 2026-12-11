/* eslint-disable no-restricted-syntax -- React error boundaries require a class component */
import React from 'react';

export type AnalyticsErrorBoundaryProps = {
  /** Content rendered inside the boundary; replaced by the fallback when a descendant throws. */
  children: React.ReactNode;
  /** Content rendered instead of the children after the boundary catches an error; when omitted, nothing is rendered on error. */
  fallback?: React.ReactNode;
};

type AnalyticsErrorBoundaryState = {error: Error | null};

export class AnalyticsErrorBoundary extends React.Component<
  AnalyticsErrorBoundaryProps & {captureException: (error: Error) => void},
  AnalyticsErrorBoundaryState
> {
  override state: AnalyticsErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): AnalyticsErrorBoundaryState {
    return {error};
  }

  override componentDidCatch(error: Error) {
    this.props.captureException(error);
  }

  override render() {
    if (this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return null;
    }
    return this.props.children;
  }
}

// The analytics-connected wrapper lives in its own module named after
// it (one-component-per-module, #858 tranche 13); re-exported here so
// existing imports from './AnalyticsErrorBoundary.js' keep working.
export {AnalyticsErrorBoundaryProvider} from './AnalyticsErrorBoundaryProvider.js';
