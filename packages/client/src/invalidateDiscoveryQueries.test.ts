import type {QueryClient} from '@tanstack/react-query';

import {
  invalidateDiscoveryQueries,
  invalidateDiscoveryQuery,
} from './invalidateDiscoveryQueries.js';
import type {AnalyticsLogger} from './useAnalyticsLogger.js';

const makeLogger = (): AnalyticsLogger => ({
  trace: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
});

const makeQueryClient = (implementation: () => Promise<void>) => {
  const invalidateQueries = jest.fn(implementation);
  const queryClient = {invalidateQueries} as unknown as QueryClient;
  return {invalidateQueries, queryClient};
};

const flushPromises = async () => {
  await new Promise<void>(resolve => {
    setTimeout(resolve, 0);
  });
};

describe('invalidateDiscoveryQueries', () => {
  test('invalidates each discovery query key and does not warn on success', async () => {
    const logger = makeLogger();
    const {invalidateQueries, queryClient} = makeQueryClient(() =>
      Promise.resolve(),
    );

    invalidateDiscoveryQueries(queryClient, logger, 'user-1');
    await flushPromises();

    expect(invalidateQueries).toHaveBeenCalledTimes(3);
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['discoveryFeed', 'user-1'],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['savedRecipes', 'user-1'],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['publicRecipeDiscovery'],
    });
    expect(logger.warn).not.toHaveBeenCalled();
  });

  test('logs a warning with the error message when invalidation rejects with an Error', async () => {
    const logger = makeLogger();
    const {queryClient} = makeQueryClient(() =>
      Promise.reject(new Error('cache unavailable')),
    );

    invalidateDiscoveryQuery(queryClient, logger, ['discoveryFeed', 'user-1']);
    await flushPromises();

    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledWith(
      'failed to refresh discovery queries after a discovery change',
      {error: 'cache unavailable'},
    );
  });

  test('logs a warning with the stringified value when invalidation rejects with a non-Error', async () => {
    const logger = makeLogger();
    const {queryClient} = makeQueryClient(() =>
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- intentional non-Error rejection to cover the String(error) logging branch
      Promise.reject('plain failure'),
    );

    invalidateDiscoveryQuery(queryClient, logger, ['savedRecipes', 'user-1']);
    await flushPromises();

    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledWith(
      'failed to refresh discovery queries after a discovery change',
      {error: 'plain failure'},
    );
  });

  test('logs a warning for each rejected invalidation in invalidateDiscoveryQueries', async () => {
    const logger = makeLogger();
    const {queryClient} = makeQueryClient(() =>
      Promise.reject(new Error('cache unavailable')),
    );

    invalidateDiscoveryQueries(queryClient, logger, 'user-1');
    await flushPromises();

    expect(logger.warn).toHaveBeenCalledTimes(3);
    expect(logger.warn).toHaveBeenCalledWith(
      'failed to refresh discovery queries after a discovery change',
      {error: 'cache unavailable'},
    );
  });
});
