import {createRecipesApi} from './recipesApi.js';

describe('createRecipesApi get', () => {
  test('appends an encoded share token when one is supplied', async () => {
    const fetch = jest.fn().mockResolvedValue({id: 'recipe-1'});
    const api = createRecipesApi({fetch});

    await api.get('recipe-1', {shareToken: 'a b&c=d'});

    expect(fetch).toHaveBeenCalledWith('/recipes/recipe-1?t=a%20b%26c%3Dd');
  });

  test('omits the query when no share token is supplied', async () => {
    const fetch = jest.fn().mockResolvedValue({id: 'recipe-1'});
    const api = createRecipesApi({fetch});

    await api.get('recipe-1');
    await api.get('recipe-1', {});
    await api.get('recipe-1', {shareToken: ''});

    expect(fetch).toHaveBeenCalledWith('/recipes/recipe-1');
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('?t='),
    );
  });
});
