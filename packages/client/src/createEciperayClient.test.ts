import {createApiClient} from './createApiClient.js';
import {createEciperayClient} from './createEciperayClient.js';
import {makeRecipeDetail} from './test/fixtures/recipe.js';

describe('createEciperayClient', () => {
  const makeClient = () => {
    const fetch = jest.fn().mockResolvedValue(makeRecipeDetail());
    return {api: {fetch}, client: createEciperayClient({fetch})};
  };

  test('recipes api methods', async () => {
    const {api, client} = makeClient();
    await client.recipes.list();
    await client.recipes.list({});
    await client.recipes.list({limit: 50, offset: 10});
    await client.recipes.list({search: 'pasta', limit: 50, offset: 10});
    await client.recipes.listSharedWithMe({limit: 25, offset: 5});
    await client.recipes.get('r1');
    await client.recipes.getPublic('r1');
    await client.recipes.getPublic('r1', {slug: 'pasta', shareToken: 'tok'});
    await client.recipes.listPublic();
    await client.recipes.listPublic({
      search: 'pasta',
      limit: 20,
      offset: 5,
      sort: 'newest',
    });
    await client.recipes.create({
      title: 'T',
      servings: 2,
      ingredients: [],
      instructions: [],
      tagIds: [],
    });
    await client.recipes.put('r1', {
      title: 'T',
      servings: 2,
      ingredients: [],
      instructions: [],
      tagIds: [],
    });
    await client.recipes.patchSharing('r1', {
      visibility: 'unlisted',
      publishingConsent: true,
    });
    await client.recipes.patchProvenance('r1', {
      source: 'import_cookbook_photo',
      detail: 'The Weeknight Cookbook',
    });
    await client.recipes.rotateShareToken('r1');
    await client.recipes.getShareLink('r1');
    await client.recipes.delete('r1');
    await client.recipes.exportRecipes([
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    ]);
    await client.recipes.clone('r1');
    await client.recipes.clone('r1', {shareToken: 'tok'});
    await client.recipes.putRating('r1', {stars: 4});
    await client.recipes.deleteRating('r1');
    await client.recipes.listComments('r1');
    await client.recipes.createComment('r1', {body: 'Nice!'});
    await client.recipes.updateComment('r1', 'c1', {body: 'Updated'});
    await client.recipes.deleteComment('r1', 'c1');
    await client.recipes.listPublicComments('r1');
    await client.recipes.listPublicComments('r1', {shareToken: 'tok'});
    const controller = new AbortController();
    await client.recipes.list({search: 'soup'}, controller.signal);
    expect(api.fetch).toHaveBeenCalledWith('/recipes');
    expect(api.fetch).toHaveBeenCalledWith('/recipes?limit=50&offset=10');
    expect(api.fetch).toHaveBeenCalledWith('/recipes?search=soup', {
      signal: controller.signal,
    });
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes?search=pasta&limit=50&offset=10',
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/shared-with-me?limit=25&offset=5',
    );
    expect(api.fetch).toHaveBeenCalledWith('/recipes/r1');
    expect(api.fetch).toHaveBeenCalledWith('/public/recipes/r1');
    expect(api.fetch).toHaveBeenCalledWith('/public/recipes/r1/pasta?t=tok');
    expect(api.fetch).toHaveBeenCalledWith('/public/recipes');
    expect(api.fetch).toHaveBeenCalledWith(
      '/public/recipes?search=pasta&sort=newest&limit=20&offset=5',
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1',
      expect.objectContaining({method: 'PUT'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/sharing',
      expect.objectContaining({method: 'PATCH'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/recipes/r1/provenance', {
      method: 'PATCH',
      body: JSON.stringify({
        source: 'import_cookbook_photo',
        detail: 'The Weeknight Cookbook',
      }),
    });
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/sharing/rotate-token',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/sharing/share-link',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1',
      expect.objectContaining({method: 'DELETE'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/export',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/clone',
      expect.objectContaining({method: 'POST', body: '{}'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/clone',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({shareToken: 'tok'}),
      }),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/rating',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({stars: 4}),
      }),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/rating',
      expect.objectContaining({method: 'DELETE'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/recipes/r1/comments');
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/comments',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({body: 'Nice!'}),
      }),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/comments/c1',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({body: 'Updated'}),
      }),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/comments/c1',
      expect.objectContaining({method: 'DELETE'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/public/recipes/r1/comments');
    expect(api.fetch).toHaveBeenCalledWith('/public/recipes/r1/comments?t=tok');
  });

  test('recipes listAll fetches all pages', async () => {
    const fetch = jest.fn().mockResolvedValue([]);
    const client = createEciperayClient({fetch});
    await client.recipes.listAll();
    expect(fetch).toHaveBeenCalledWith('/recipes?limit=100&offset=0');
  });

  test('import, auth, tags, ai, versions, cookLogs apis', async () => {
    const {api, client} = makeClient();
    await client.import.importUrl('https://example.com');
    await client.import.importImage('base64');
    await client.import.importText('Pasta recipe');
    await client.import.importBulk({
      formatVersion: 1,
      exportedAt: '2024-01-01T00:00:00.000Z',
      recipes: [],
    });
    await client.auth.syncUser();
    await client.account.exportData();
    await client.account.getNutritionGoals();
    await client.account.putNutritionGoals({
      caloriesMin: 1800,
      caloriesMax: 2200,
      proteinGMin: 150,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: 70,
      satietyScoreMax: null,
    });
    await client.account.deleteAccount();
    await client.meals.list();
    await client.meals.get('m1');
    await client.meals.create({
      title: 'Dinner',
      recipes: [{recipeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}],
    });
    await client.meals.put('m1', {
      title: 'Dinner',
      recipes: [{recipeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}],
    });
    await client.meals.cookPlan('m1');
    await client.meals.cookPlan('m1', {refresh: true});
    await client.meals.delete('m1');
    await client.mealPlans.list();
    await client.mealPlans.get('p1');
    await client.mealPlans.create({
      title: 'Week',
      entries: [{mealId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}],
    });
    await client.mealPlans.put('p1', {
      title: 'Week',
      entries: [{mealId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}],
    });
    await client.mealPlans.shoppingList('p1');
    await client.mealPlans.delete('p1');
    await client.tags.list();
    await client.tags.create('Dinner', '#fff');
    await client.tags.update('t1', {name: 'Supper'});
    await client.tags.delete('t1');
    await client.ai.nutrition('r1');
    await client.ai.nutrition('r1', {refresh: true});
    await client.ai.substitutions('r1', ['flour', 'salt']);
    await client.ai.generateImage({
      title: 'Soup',
      description: 'Warm soup',
      ingredients: [{name: 'broth', quantity: 4, unit: 'cups'}],
      instructions: ['Simmer broth'],
    });
    await client.ai.generateDescription({
      title: 'Soup',
      ingredients: ['broth'],
      instructions: ['Simmer'],
    });
    await client.versions.list('r1');
    await client.versions.get('r1', 'v1');
    await client.versions.create('r1');
    await client.versions.put('r1', 'v1', {
      title: 'T',
      servings: 2,
      ingredients: [],
      instructions: [],
      tagIds: [],
    });
    await client.versions.activate('r1', 'v1');
    await client.versions.tweakWithAi('r1', 'make it spicier');
    await client.versions.startImportEdits('r1');
    await client.recipes.acceptImport('r1');
    await client.createAi.start('quick pasta');
    await client.createAi.approvePlan('session-1');
    await client.createAi.createRecipe('session-1');
    await client.cookLogs.list('r1', 'v1');
    await client.cookLogs.create('r1', 'v1', {notes: 'Great'});
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/import/url',
      expect.any(Object),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/import/image',
      expect.any(Object),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/import/text',
      expect.any(Object),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/import/bulk',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/auth/sync',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/account/export');
    expect(api.fetch).toHaveBeenCalledWith('/account/nutrition-goals');
    expect(api.fetch).toHaveBeenCalledWith(
      '/account/nutrition-goals',
      expect.objectContaining({method: 'PUT'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/account',
      expect.objectContaining({method: 'DELETE'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/meals');
    expect(api.fetch).toHaveBeenCalledWith('/meals/m1');
    expect(api.fetch).toHaveBeenCalledWith('/meals/m1/cook-plan');
    expect(api.fetch).toHaveBeenCalledWith('/meals/m1/cook-plan?refresh=true');
    expect(api.fetch).toHaveBeenCalledWith('/meal-plans');
    expect(api.fetch).toHaveBeenCalledWith('/meal-plans/p1/shopping-list');
    expect(api.fetch).toHaveBeenCalledWith('/tags');
    expect(api.fetch).toHaveBeenCalledWith(
      '/tags',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/tags/t1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({name: 'Supper'}),
      }),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/tags/t1',
      expect.objectContaining({method: 'DELETE'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/recipes/r1/ai/nutrition');
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/ai/nutrition?refresh=true',
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/ai/substitutions?missing=flour&missing=salt',
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/ai/generate-image',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/ai/generate-description',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/recipes/r1/versions');
    expect(api.fetch).toHaveBeenCalledWith('/recipes/r1/versions/v1');
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/versions',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/versions/v1',
      expect.objectContaining({method: 'PUT'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/versions/v1/activate',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/versions/ai',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/import/start-edits',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/import/accept',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/import/ai/sessions',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/import/ai/sessions/session-1/approve-plan',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/import/ai/sessions/session-1/create-recipe',
      expect.objectContaining({method: 'POST'}),
    );
    expect(api.fetch).toHaveBeenCalledWith('/recipes/r1/versions/v1/cooks');
    expect(api.fetch).toHaveBeenCalledWith(
      '/recipes/r1/versions/v1/cooks',
      expect.objectContaining({method: 'POST'}),
    );
  });

  test('createApiClient integrates with fetch', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: true,
        status: 201,
        json: () => Promise.resolve({id: 'new'}),
      });
    const api = createApiClient({
      baseUrl: 'http://localhost:8080',
      getToken: () => Promise.resolve('t'),
    });
    const client = createEciperayClient(api);
    await client.recipes.create({
      title: 'T',
      servings: 2,
      ingredients: [],
      instructions: [],
      tagIds: [],
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:8080/recipes',
      expect.objectContaining({method: 'POST'}),
    );
  });
});
