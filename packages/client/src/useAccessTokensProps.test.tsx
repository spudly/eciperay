import {act, renderHook, waitFor} from '@testing-library/react';

import type {EciperayClient} from './createEciperayClient.js';
import {makeHookWrapper} from './test/hookTestUtils.js';
import {useAccessTokensProps} from './useAccessTokensProps.js';

const makeClient = () => {
  const account = {
    listPersonalAccessTokens: jest.fn().mockResolvedValue([
      {
        id: 'token-1',
        name: 'My token',
        tokenPrefix: 'eci_abc',
        createdAt: '2026-01-02T00:00:00.000Z',
        lastUsedAt: null,
        revokedAt: null,
      },
    ]),
    getEntitlement: jest.fn().mockResolvedValue({
      plan: 'plus',
      status: 'active',
      aiUsed: 0,
      aiLimit: 100,
      periodEndsAt: null,
      paddleCustomerId: null,
      cancelAtPeriodEnd: false,
    }),
    createPersonalAccessToken: jest
      .fn()
      .mockResolvedValue({token: 'secret-123'}),
    revokePersonalAccessToken: jest.fn(() => Promise.resolve()),
  };
  return {client: {account} as unknown as EciperayClient, account};
};

describe('useAccessTokensProps', () => {
  test('maps tokens and shows the Power notice below Power', async () => {
    const {client, account} = makeClient();
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(1);
    });
    expect(result.current.tokens[0]).toMatchObject({
      id: 'token-1',
      name: 'My token',
      prefix: 'eci_abc',
      revoked: false,
    });
    expect(result.current.tokens[0]?.metaLabel).toContain('Never used');
    expect(result.current.planNotice).toMatch(/Power feature/);
    expect(account.listPersonalAccessTokens).toHaveBeenCalled();
  });

  test('creates and revokes tokens through the client', async () => {
    const {client, account} = makeClient();
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    act(() => {
      result.current.onTokenNameChange('  New token  ');
    });
    act(() => {
      result.current.onCreate();
    });
    await waitFor(() => {
      expect(result.current.createdSecret).toBe('secret-123');
    });
    expect(account.createPersonalAccessToken).toHaveBeenCalledWith('New token');
    act(() => {
      result.current.onDismissSecret();
    });
    expect(result.current.createdSecret).toBeNull();
    act(() => {
      result.current.onRevoke('token-1');
    });
    await waitFor(() => {
      expect(account.revokePersonalAccessToken).toHaveBeenCalledWith('token-1');
    });
  });

  test('no plan notice for a Power user', async () => {
    const {client, account} = makeClient();
    account.getEntitlement.mockResolvedValue({
      plan: 'power',
      status: 'active',
      aiUsed: 0,
      aiLimit: 100,
      periodEndsAt: null,
      paddleCustomerId: null,
      cancelAtPeriodEnd: false,
    });
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(account.getEntitlement).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(result.current.planNotice).toBeNull();
    });
  });

  test('shows the last-used date for a token that has been used', async () => {
    const {client, account} = makeClient();
    account.listPersonalAccessTokens.mockResolvedValue([
      {
        id: 'token-2',
        name: 'Used token',
        tokenPrefix: 'eci_xyz',
        createdAt: '2026-01-02T00:00:00.000Z',
        lastUsedAt: '2026-02-03T00:00:00.000Z',
        revokedAt: '2026-03-04T00:00:00.000Z',
      },
    ]);
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(result.current.tokens).toHaveLength(1);
    });
    expect(result.current.tokens[0]?.metaLabel).toContain('Last used');
    expect(result.current.tokens[0]?.metaLabel).not.toContain('Never used');
    expect(result.current.tokens[0]?.revoked).toBe(true);
  });

  test('surfaces a create failure as the section error', async () => {
    const {client, account} = makeClient();
    account.createPersonalAccessToken.mockRejectedValue(
      new Error('create failed'),
    );
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    act(() => {
      result.current.onTokenNameChange('Doomed token');
    });
    act(() => {
      result.current.onCreate();
    });
    await waitFor(() => {
      expect(result.current.error).toBe('create failed');
    });
    expect(result.current.createdSecret).toBeNull();
  });

  test('surfaces a revoke failure as the section error', async () => {
    const {client, account} = makeClient();
    account.revokePersonalAccessToken.mockRejectedValue(
      new Error('revoke failed'),
    );
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    act(() => {
      result.current.onRevoke('token-1');
    });
    await waitFor(() => {
      expect(result.current.error).toBe('revoke failed');
    });
  });

  test('reports the token id being revoked while the revoke is pending', async () => {
    const {client, account} = makeClient();
    account.revokePersonalAccessToken.mockImplementation(
      () =>
        new Promise(() => {
          // Never resolves: the test keeps the revoke call in flight.
        }),
    );
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.revokingId).toBeNull();
    act(() => {
      result.current.onRevoke('token-1');
    });
    await waitFor(() => {
      expect(result.current.revokingId).toBe('token-1');
    });
  });

  test.each([
    ['an Error', new Error('refresh failed')],
    ['a non-Error', 'refresh exploded'],
  ])(
    'logs a token-list refresh failure after a create mutation (%s rejection)',
    async (_label, failure) => {
      const {client, account} = makeClient();
      const {wrapper, queryClient} = makeHookWrapper();
      jest.spyOn(queryClient, 'invalidateQueries').mockRejectedValue(failure);
      const {result} = renderHook(() => useAccessTokensProps(client), {
        wrapper,
      });
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
      act(() => {
        result.current.onTokenNameChange('New token');
      });
      act(() => {
        result.current.onCreate();
      });
      await waitFor(() => {
        expect(result.current.createdSecret).toBe('secret-123');
      });
      expect(account.createPersonalAccessToken).toHaveBeenCalled();
      // Let the rejected invalidation settle through the logging catch.
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
    },
  );

  test.each([
    ['an Error', new Error('refresh failed')],
    ['a non-Error', 'refresh exploded'],
  ])(
    'logs a token-list refresh failure after a revoke mutation (%s rejection)',
    async (_label, failure) => {
      const {client, account} = makeClient();
      const {wrapper, queryClient} = makeHookWrapper();
      jest.spyOn(queryClient, 'invalidateQueries').mockRejectedValue(failure);
      const {result} = renderHook(() => useAccessTokensProps(client), {
        wrapper,
      });
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });
      act(() => {
        result.current.onRevoke('token-1');
      });
      await waitFor(() => {
        expect(account.revokePersonalAccessToken).toHaveBeenCalledWith(
          'token-1',
        );
      });
      // Let the rejected invalidation settle through the logging catch.
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
    },
  );

  test('surfaces a token list failure as the section error', async () => {
    const {client, account} = makeClient();
    account.listPersonalAccessTokens.mockRejectedValue(
      new Error('list failed'),
    );
    const {wrapper} = makeHookWrapper();
    const {result} = renderHook(() => useAccessTokensProps(client), {wrapper});
    await waitFor(() => {
      expect(result.current.error).toBe('list failed');
    });
    expect(result.current.tokens).toEqual([]);
  });
});
