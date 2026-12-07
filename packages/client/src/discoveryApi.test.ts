import {createDiscoveryApi} from './discoveryApi.js';

describe('createDiscoveryApi', () => {
  test('calls show-less endpoints', async () => {
    const fetch = jest.fn().mockResolvedValue({});
    const api = createDiscoveryApi({fetch});

    await api.showLess('r1');
    await api.undoShowLess('r1');
    await api.listShowLess();

    expect(fetch).toHaveBeenCalledWith('/discovery/recipes/r1/show-less', {
      method: 'POST',
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/recipes/r1/show-less', {
      method: 'DELETE',
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/show-less');
  });

  test('calls feed, save, and hidden endpoints with paging', async () => {
    const fetch = jest.fn().mockResolvedValue({});
    const api = createDiscoveryApi({fetch});

    await api.feed();
    await api.feed({limit: 20, offset: 40});
    await api.save('r1');
    await api.unsave('r1');
    await api.listSaved();
    await api.listSaved({limit: 10});
    await api.hide('r1');
    await api.unhide('r1');
    await api.listHidden({offset: 5});

    expect(fetch).toHaveBeenCalledWith('/discovery/feed');
    expect(fetch).toHaveBeenCalledWith('/discovery/feed?limit=20&offset=40');
    expect(fetch).toHaveBeenCalledWith('/discovery/saved/r1', {
      method: 'PUT',
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/saved/r1', {
      method: 'DELETE',
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/saved');
    expect(fetch).toHaveBeenCalledWith('/discovery/saved?limit=10');
    expect(fetch).toHaveBeenCalledWith('/discovery/hidden/r1', {
      method: 'PUT',
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/hidden/r1', {
      method: 'DELETE',
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/hidden?offset=5');
  });

  test('calls signal and following endpoints', async () => {
    const fetch = jest.fn().mockResolvedValue({});
    const api = createDiscoveryApi({fetch});

    await api.recordSignal('r1', {signal: 'interest', dwellMs: 4200});
    await api.listFollowing();
    await api.follow('u2');
    await api.unfollow('u2');

    expect(fetch).toHaveBeenCalledWith('/discovery/signals/r1', {
      method: 'POST',
      body: JSON.stringify({signal: 'interest', dwellMs: 4200}),
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/following');
    expect(fetch).toHaveBeenCalledWith('/discovery/following/u2', {
      method: 'PUT',
    });
    expect(fetch).toHaveBeenCalledWith('/discovery/following/u2', {
      method: 'DELETE',
    });
  });
});
