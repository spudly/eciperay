import type {ApiClient} from './createApiClient.js';

/**
 * Distinct ingredient names across the viewer's own + shared + saved recipes
 * (#794 tranche 3): the By-ingredient browse mode's picker data source.
 * Selecting a name applies the existing `ingredient` list filter. Kept apart
 * from recipesApi.ts, which is at its max-lines budget.
 */
export const createIngredientNamesApi = (client: ApiClient) => ({
  listIngredientNames: () =>
    client.fetch<string[]>('/recipes/ingredient-names'),
});
