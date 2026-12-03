import {createAiApi} from './aiApi.js';
import type {ApiClient} from './createApiClient.js';

describe('createAiApi', () => {
  test('linkIngredients posts the ingredients and instructions to the link-ingredients endpoint', async () => {
    const result = {
      links: [{instructionId: 's-1', ingredientIds: ['i-flour']}],
      unreferencedIngredientIds: ['i-salt'],
    };
    const fetch = jest.fn().mockResolvedValue(result);
    const api = createAiApi({fetch} as unknown as ApiClient);

    const input = {
      ingredients: [
        {id: 'i-flour', name: 'Flour'},
        {id: 'i-salt', name: 'Salt'},
      ],
      instructions: [{id: 's-1', body: 'Mix the flour'}],
    };
    await expect(api.linkIngredients('r-1', input)).resolves.toBe(result);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/recipes/r-1/ai/link-ingredients', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  });
});
