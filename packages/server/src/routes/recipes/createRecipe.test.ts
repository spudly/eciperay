import request from 'supertest';

import {makeIngredientInput} from '../../test/fixtures/ingredient.js';
import {makeRecipeInput} from '../../test/fixtures/recipe.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {mockBillingPlan} from '../../test/mockBilling.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});
const TAG_ID = '11111111-1111-4111-8111-111111111111';

const mockCreateFlow = () => {
  mockBillingPlan(mockQuery, 'plus');
  mockQuery
    .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
    .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
};

describe('POST /recipes', () => {
  test('returns 201 with recipe detail after creation', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockCreateFlow();

    const res = await request(getApp())
      .post('/api/recipes')
      .set('Authorization', 'Bearer valid-token')
      .send(makeRecipeInput());

    expect(res.status).toBe(201);
    expect(responseBody(res).recipeId).toBe('recipe-uuid-1');
    expect(responseBody(res).versionId).toBeDefined();
    expect(responseBody(res).title).toBe('Test Recipe');
    expect(responseBody(res).userId).toBe('user-uuid-1');
  });

  test('creates recipe with null optional fields (covers ?? null branches)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockCreateFlow();

    const res = await request(getApp())
      .post('/api/recipes')
      .set('Authorization', 'Bearer valid-token')
      .send(
        makeRecipeInput({
          description: null,
          prepTimeMin: null,
          cookTimeMin: null,
          totalTimeMin: null,
          ingredients: [
            makeIngredientInput({quantity: null, unit: null, notes: null}),
          ],
        }),
      );

    expect(res.status).toBe(201);
  });

  test('creates recipe with tags (covers linkTag)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockCreateFlow();

    const res = await request(getApp())
      .post('/api/recipes')
      .set('Authorization', 'Bearer valid-token')
      .send(makeRecipeInput({tagIds: [TAG_ID]}));

    expect(res.status).toBe(201);
  });

  test('returns 400 when body is invalid', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes')
      .set('Authorization', 'Bearer valid-token')
      .send({title: ''});
    expect(res.status).toBe(400);
  });

  test('persists caller-declared provenance with its default visibility (#609 tranche 3)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockCreateFlow();
    const callsBefore = mockQuery.mock.calls.length;

    const res = await request(getApp())
      .post('/api/recipes')
      .set('Authorization', 'Bearer <redacted>')
      .send(
        makeRecipeInput({
          sourceUrl: 'https://example.com/soup',
          provenance: {source: 'import_url', detail: null},
        }),
      );

    expect(res.status).toBe(201);
    const provenanceCall = mockQuery.mock.calls
      .slice(callsBefore)
      .find(([sql]) => sql.includes('set provenance_source'));
    expect(provenanceCall?.[1]).toEqual([
      'recipe-uuid-1',
      'import_url',
      // Detail omitted: falls back to the input's sourceUrl.
      'https://example.com/soup',
      // No source author declared (#900).
      null,
      'public',
      // Owner id: the #969 internal/test guard parameter.
      'user-uuid-1',
    ]);
  });

  test('an explicit visibility overrides the provenance default (#609 tranche 3)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockCreateFlow();
    const callsBefore = mockQuery.mock.calls.length;

    const res = await request(getApp())
      .post('/api/recipes')
      .set('Authorization', 'Bearer <redacted>')
      .send(
        makeRecipeInput({
          provenance: {source: 'original', detail: null},
          visibility: 'private',
        }),
      );

    expect(res.status).toBe(201);
    const provenanceCall = mockQuery.mock.calls
      .slice(callsBefore)
      .find(([sql]) => sql.includes('set provenance_source'));
    expect(provenanceCall?.[1]).toEqual([
      'recipe-uuid-1',
      'original',
      null,
      // No source author declared (#900).
      null,
      'private',
      // Owner id: the #969 internal/test guard parameter.
      'user-uuid-1',
    ]);
  });

  test('returns 400 for a declared provenance detail that is not an http(s) URL', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');

    const res = await request(getApp())
      .post('/api/recipes')
      .set('Authorization', 'Bearer <redacted>')
      .send(
        makeRecipeInput({
          provenance: {source: 'import_url', detail: 'ftp://example.com/x'},
        }),
      );

    expect(res.status).toBe(400);
    expect(responseBody(res).error).toMatch(/http\(s\) URL/);
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp())
      .post('/api/recipes')
      .send(makeRecipeInput());
    expect(res.status).toBe(401);
  });
});

