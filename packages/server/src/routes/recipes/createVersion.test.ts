import request from 'supertest';

import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {makeVersionDetailRow} from '../../test/fixtures/versionRow.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

const mockCreateVersionFlow = () => {
  mockQuery
    .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
    .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
    .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
    // cloneVersionChildren: one combined ingredient+instruction clone
    // statement (#737) plus the tag clone.
    .mockResolvedValueOnce(makeQueryResult([]))
    .mockResolvedValueOnce(makeQueryResult([]))
    .mockResolvedValue(
      makeQueryResult([
        makeVersionDetailRow({
          id: 'version-uuid-2',
          version_id: 'version-uuid-2',
          version_number: 2,
          active_version_id: 'version-uuid-1',
          active_version_number: 1,
          cook_log_count: 0,
          derived_from_version_id: 'version-uuid-1',
        }),
      ]),
    );
};

describe('POST /recipes/:id/versions', () => {
  test('returns 201 when the source version row carries no tips', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([{...makeRecipeDetailRow(), tips: undefined}]),
      )
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValue(
        makeQueryResult([
          makeVersionDetailRow({
            id: 'version-uuid-2',
            version_id: 'version-uuid-2',
            version_number: 2,
            active_version_id: 'version-uuid-1',
            active_version_number: 1,
            cook_log_count: 0,
            derived_from_version_id: 'version-uuid-1',
          }),
        ]),
      );

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/versions')
      .set('Authorization', 'Bearer <redacted>');

    expect(res.status).toBe(201);
    expect(responseBody(res).versionNumber).toBe(2);
  });

  test('returns 201 with cloned draft version', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockCreateVersionFlow();

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/versions')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(201);
    expect(responseBody(res).versionNumber).toBe(2);
    expect(responseBody(res).derivedRole).toBe('draft');
  });

  test('clones children with fresh ingredient IDs and remapped references (#737 regression)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockCreateVersionFlow();

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/versions')
      .set('Authorization', 'Bearer <redacted>');

    expect(res.status).toBe(201);
    const sqlCalls = mockQuery.mock.calls.map(call => call[0]);
    const clone = sqlCalls.find(sql => sql.includes('insert into ingredients'));
    // The old verbatim copy (`select id, $2, ...`) reused source
    // ingredient primary keys and violated ingredients_pkey whenever a
    // version with ingredients was cloned.
    expect(clone).toBeDefined();
    expect(clone).not.toContain('select id, $2');
    expect(clone).toContain('gen_random_uuid()');
    // Instruction references are rewritten through the same mapping, so
    // the cloned instructions resolve to the new version's own
    // (fresh) ingredient IDs rather than the source version's.
    expect(clone).toContain('insert into instructions');
    expect(clone).toContain('jsonb_array_elements_text');
    const cloneParams = mockQuery.mock.calls.find(call =>
      call[0].includes('insert into ingredients'),
    )?.[1];
    expect(cloneParams).toEqual(['version-uuid-1', 'version-uuid-2']);
  });


  test('returns 404 when recipe is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post('/api/recipes/missing-id/versions')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });





  test('returns 500 when created version cannot be fetched', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/versions')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(500);
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp()).post(
      '/api/recipes/recipe-uuid-1/versions',
    );
    expect(res.status).toBe(401);
  });

  test('throws when version insert returns no id', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([]));

    await expect(
      request(getApp())
        .post('/api/recipes/recipe-uuid-1/versions')
        .set('Authorization', 'Bearer valid-token'),
    ).resolves.toMatchObject({status: 500});
  });
});
