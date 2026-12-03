import {createAuthApi} from './authApi.js';

describe('createAuthApi', () => {
  test('me fetches the signed-in user profile from /auth/me', async () => {
    const user = {id: 'u-1', email: 'test@example.com', isAdmin: true};
    const fetch = jest.fn().mockResolvedValue(user);
    const api = createAuthApi({fetch});

    await expect(api.me()).resolves.toBe(user);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/auth/me');
  });

  test('syncUser posts to /auth/sync', async () => {
    // eslint-disable-next-line unicorn/no-useless-undefined -- pins that syncUser's fetch resolves with no payload
    const fetch = jest.fn().mockResolvedValue(undefined);
    const api = createAuthApi({fetch});

    await api.syncUser();

    expect(fetch).toHaveBeenCalledWith('/auth/sync', {method: 'POST'});
  });
});
