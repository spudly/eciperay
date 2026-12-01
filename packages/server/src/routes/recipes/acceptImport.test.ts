import {jest} from '@jest/globals';
import request from 'supertest';

import type {AutoImageRecipeContext} from '../../lib/autoGenerateRecipeImage.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';

// #535: acceptImport schedules the auto-image trigger from the refreshed
// detail — capture the scheduler behind a mutable factory (the app loads
// lazily in beforeAll, after these mocks are registered).
const actualAutoImageModule =
  await import('../../lib/autoGenerateRecipeImage.js');

const mockScheduleAutoGenerateRecipeImage =
  jest.fn<typeof actualAutoImageModule.scheduleAutoGenerateRecipeImage>();

jest.unstable_mockModule('../../lib/autoGenerateRecipeImage.js', () => ({
  autoGenerateRecipeImage: actualAutoImageModule.autoGenerateRecipeImage,
  autoImageContextFromDetail:
    actualAutoImageModule.autoImageContextFromDetail,
  scheduleAutoGenerateRecipeImage: (
    ...args: Parameters<
      typeof actualAutoImageModule.scheduleAutoGenerateRecipeImage
    >
  ) => { mockScheduleAutoGenerateRecipeImage(...args); },
}));

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

describe('POST /recipes/:id/import/accept', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockScheduleAutoGenerateRecipeImage.mockReset();
  });

  test('accepts import', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow()]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow()]),
      );
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/import/accept')
      .set('Authorization', 'Bearer valid-token')
      .send();
    expect(res.status).toBe(200);
  });

  test('schedules auto-image generation from the refreshed detail (#535)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow()]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow()]),
      );
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/import/accept')
      .set('Authorization', 'Bearer valid-token')
      .send();
    expect(res.status).toBe(200);
    expect(mockScheduleAutoGenerateRecipeImage).toHaveBeenCalledTimes(1);
    expect(mockScheduleAutoGenerateRecipeImage).toHaveBeenCalledWith(
      {
        userId: expect.any(String) as string,
        supabaseUid: 'user-uuid-1',
        recipe: expect.objectContaining({
          recipeId: 'recipe-uuid-1',
          imageUrl: null,
        }) as AutoImageRecipeContext,
      },
      mockQuery,
    );
  });

  test('returns 404 when recipe not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/missing/import/accept')
      .set('Authorization', 'Bearer valid-token')
      .send();
    expect(res.status).toBe(404);
  });


  test('returns 404 when refreshed recipe is missing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow()]),
      )
      .mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/import/accept')
      .set('Authorization', 'Bearer valid-token')
      .send();
    expect(res.status).toBe(404);
  });
});
