import type {FC} from 'react';

import {
  AnalyticsErrorBoundary,
  type AnalyticsErrorBoundaryProps,
} from './AnalyticsErrorBoundary.js';
import {useAnalytics} from './AnalyticsProvider.js';

export const AnalyticsErrorBoundaryProvider: FC<
  AnalyticsErrorBoundaryProps
> = ({children, fallback}) => {
  const analytics = useAnalytics();

  return (
    <AnalyticsErrorBoundary
      captureException={error => {
        analytics.captureException(error);
      }}
      fallback={fallback}
    >
      {children}
    </AnalyticsErrorBoundary>
  );
};
