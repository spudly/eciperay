import React, {createContext, useContext} from 'react';

import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  type AnalyticsClient,
} from './createAnalytics.js';

const AnalyticsContext = createContext<AnalyticsClient | null>(null);

type AnalyticsProviderProps = {
  /** The analytics client provided to descendants through context. */
  analytics: AnalyticsClient;
  /** Content that can consume the analytics client via useAnalytics. */
  children: React.ReactNode;
};

export const AnalyticsProvider: React.FC<AnalyticsProviderProps> = ({
  analytics,
  children,
}) => (
  <AnalyticsContext.Provider value={analytics}>
    {children}
  </AnalyticsContext.Provider>
);

export const useAnalytics = (): AnalyticsClient => {
  const analytics = useContext(AnalyticsContext);
  if (analytics) {
    return analytics;
  }
  return createAnalytics(createNoopAnalyticsAdapter(), 'web');
};
