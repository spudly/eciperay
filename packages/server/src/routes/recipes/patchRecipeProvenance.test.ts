import request from 'supertest';

import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

describe('PATCH /recipes/:id/provenance (#609 tranche 3)', () => {
  test('records the declared provenance on an owned recipe', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        makeRecipeDetailRow({source_url: 'https://example.com/soup'}),
      ]),
    );

    const res = await request(getApp())
      .patch('/api/recipes/recipe-uuid-1/provenance')
      .set('Authorization', 'Bearer <redacted>')
      .send({source: 'import_url', detail: null});

    expect(res.status).toBe(200);
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      sql.includes('set provenance_source'),
    );
    expect(updateCall?.[1]).toEqual([
      'recipe-uuid-1',
      'user-uuid-1',
      'import_url',
      // Detail omitted: falls back to the recipe's stored sourceUrl.
      'https://example.com/soup',
    ]);
  });

  test('rejects a website detail that is not an http(s) URL', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));

    const res = await request(getApp())
      .patch('/api/recipes/recipe-uuid-1/provenance')
      .set('Authorization', 'Bearer <redacted>')
      .send({source: 'import_url', detail: 'ftp://example.com/soup'});

    expect(res.status).toBe(400);
    expect(responseBody(res).error).toMatch(/http\(s\) URL/);
  });

  test('returns 404 when the recipe is not the caller’s', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .patch('/api/recipes/missing/provenance')
      .set('Authorization', 'Bearer <redacted>')
      .send({source: 'original', detail: null});

    expect(res.status).toBe(404);
  });

  test('returns 400 for an unknown provenance source', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));

    const res = await request(getApp())
      .patch('/api/recipes/recipe-uuid-1/provenance')
      .set('Authorization', 'Bearer <redacted>')
      .send({source: 'carrier_pigeon'});

    expect(res.status).toBe(400);
  });
});

describe('PATCH /recipes/:id/provenance write races', () => {
  test('returns 404 when the provenance update matches no row', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .patch('/api/recipes/recipe-uuid-1/provenance')
      .set('Authorization', 'Bearer <redacted>')
      .send({source: 'original', detail: null});

    expect(res.status).toBe(404);
    expect(responseBody(res)).toEqual({error: 'Recipe not found'});
  });

  test('returns 404 when the recipe vanishes before the refreshed read', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .patch('/api/recipes/recipe-uuid-1/provenance')
      .set('Authorization', 'Bearer <redacted>')
      .send({source: 'original', detail: null});

    expect(res.status).toBe(404);
    expect(responseBody(res)).toEqual({error: 'Recipe not found'});
  });
});
