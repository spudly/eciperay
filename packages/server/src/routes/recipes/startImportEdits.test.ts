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

const mockStartImportEditsFlow = () => {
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
          created_via: 'import_review',
          change_summary: 'Import review edits',
          active_version_id: 'version-uuid-1',
          active_version_number: 1,
          cook_log_count: 0,
          derived_from_version_id: 'version-uuid-1',
        }),
      ]),
    );
};

describe('POST /recipes/:id/import/start-edits', () => {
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
            created_via: 'import_review',
            change_summary: 'Import review edits',
            active_version_id: 'version-uuid-1',
            active_version_number: 1,
            cook_log_count: 0,
            derived_from_version_id: 'version-uuid-1',
          }),
        ]),
      );

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/import/start-edits')
      .set('Authorization', 'Bearer <redacted>');

    expect(res.status).toBe(201);
    expect(responseBody(res).versionNumber).toBe(2);
  });

  test('returns 201 with import review draft version', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockStartImportEditsFlow();

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/import/start-edits')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(201);
    expect(responseBody(res).versionNumber).toBe(2);
    expect(responseBody(res).createdVia).toBe('import_review');
    expect(responseBody(res).changeSummary).toBe('Import review edits');
  });

  test('returns 404 when recipe is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post('/api/recipes/missing-id/import/start-edits')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });


  test('returns 500 when version insert fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow()]),
      )
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/import/start-edits')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(500);
  });

  test('returns 500 when created version cannot be loaded', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow()]),
      )
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/import/start-edits')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(500);
    expect(responseBody(res).error).toBe('Failed to fetch created version');
  });
});
