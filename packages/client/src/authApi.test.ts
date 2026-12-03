import {createAuthApi} from './authApi.js';
import type {ApiClient} from './createApiClient.js';

describe('createAuthApi', () => {
  test('me fetches the signed-in user profile from /auth/me', async () => {
    const user = {id: 'u-1', email: 'test@example.com', isAdmin: true};
    const fetch = jest.fn().mockResolvedValue(user);
    const api = createAuthApi({fetch} as unknown as ApiClient);

    await expect(api.me()).resolves.toBe(user);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/auth/me');
  });

  test('syncUser posts to /auth/sync', async () => {
    const fetch = jest.fn().mockResolvedValue(undefined);
    const api = createAuthApi({fetch} as unknown as ApiClient);

    await api.syncUser();

    expect(fetch).toHaveBeenCalledWith('/auth/sync', {method: 'POST'});
  });
});
