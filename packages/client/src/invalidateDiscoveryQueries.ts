import type {QueryClient} from '@tanstack/react-query';

import {queryKeys} from './queryKeys.js';
import type {AnalyticsLogger} from './useAnalyticsLogger.js';

const logInvalidateFailure =
  (logger: AnalyticsLogger) =>
  (error: unknown) => {
    logger.warn(
      'failed to refresh discovery queries after a discovery change',
      {error: error instanceof Error ? error.message : String(error)},
    );
  };

export const invalidateDiscoveryQuery = (
  queryClient: QueryClient,
  logger: AnalyticsLogger,
  queryKey: readonly unknown[],
) => {
  queryClient
    .invalidateQueries({queryKey})
    .catch(logInvalidateFailure(logger));
};

export const invalidateDiscoveryQueries = (
  queryClient: QueryClient,
  logger: AnalyticsLogger,
  userId: string,
) => {
  invalidateDiscoveryQuery(
    queryClient,
    logger,
    queryKeys.discoveryFeed(userId),
  );
  invalidateDiscoveryQuery(queryClient, logger, queryKeys.savedRecipes(userId));
  invalidateDiscoveryQuery(queryClient, logger, ['publicRecipeDiscovery']);
};
