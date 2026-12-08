import request from 'supertest';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});
const AUTH = 'Bearer test-token';

describe('/discovery (#622 tranche 1)', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('requires auth', async () => {
    const res = await request(getApp()).get('/api/discovery/feed');
    expect(res.status).toBe(401);
  });

  test('PUT saved returns 201 with the save', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          user_id: 'user-uuid-1',
          recipe_id: 'recipe-uuid-1',
          created_at: '2026-11-21T00:00:00.000Z',
        },
      ]),
    );
    const res = await request(getApp())
      .put('/api/discovery/saved/recipe-uuid-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(201);
    expect(responseBody(res)).toEqual({
      userId: 'user-uuid-1',
      recipeId: 'recipe-uuid-1',
      createdAt: '2026-11-21T00:00:00.000Z',
    });
  });

  test('DELETE saved returns 404 when nothing was saved', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 0});
    const res = await request(getApp())
      .delete('/api/discovery/saved/recipe-uuid-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('GET hidden lists hidden recipes', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          user_id: 'user-uuid-1',
          recipe_id: 'recipe-uuid-1',
          created_at: '2026-11-21T00:00:00.000Z',
          title: 'Soup',
        },
      ]),
    );
    const res = await request(getApp())
      .get('/api/discovery/hidden')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toHaveLength(1);
    expect(responseBody(res)[0].title).toBe('Soup');
  });

  test('POST show-less returns 201 with the entry', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          user_id: 'user-uuid-1',
          source_recipe_id: 'recipe-uuid-1',
          created_at: '2026-11-23T00:00:00.000Z',
        },
      ]),
    );
    const res = await request(getApp())
      .post('/api/discovery/recipes/recipe-uuid-1/show-less')
      .set('Authorization', AUTH);
    expect(res.status).toBe(201);
    expect(responseBody(res)).toEqual({
      userId: 'user-uuid-1',
      sourceRecipeId: 'recipe-uuid-1',
      createdAt: '2026-11-23T00:00:00.000Z',
    });
  });

  test('DELETE show-less returns 404 when there is no entry to undo', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 0});
    const res = await request(getApp())
      .delete('/api/discovery/recipes/recipe-uuid-1/show-less')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('DELETE show-less returns 204 when an entry is undone', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 1});
    const res = await request(getApp())
      .delete('/api/discovery/recipes/recipe-uuid-1/show-less')
      .set('Authorization', AUTH);
    expect(res.status).toBe(204);
  });

  test('GET show-less lists sources with titles', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          user_id: 'user-uuid-1',
          source_recipe_id: 'recipe-uuid-1',
          created_at: '2026-11-23T00:00:00.000Z',
          title: 'Soup',
        },
      ]),
    );
    const res = await request(getApp())
      .get('/api/discovery/show-less')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toHaveLength(1);
    expect(responseBody(res)[0].title).toBe('Soup');
    expect(responseBody(res)[0].sourceRecipeId).toBe('recipe-uuid-1');
  });

  test('PUT following yourself returns 400', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const res = await request(getApp())
      .put('/api/discovery/following/user-uuid-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(400);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('POST signals validates the signal kind', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const res = await request(getApp())
      .post('/api/discovery/signals/recipe-uuid-1')
      .set('Authorization', AUTH)
      .send({signal: 'maybe'});
    expect(res.status).toBe(400);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('POST signals records dwell interest', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'signal-uuid-1',
          user_id: 'user-uuid-1',
          recipe_id: 'recipe-uuid-1',
          signal: 'interest',
          dwell_ms: 9000,
          created_at: '2026-11-21T00:00:00.000Z',
        },
      ]),
    );
    const res = await request(getApp())
      .post('/api/discovery/signals/recipe-uuid-1')
      .set('Authorization', AUTH)
      .send({signal: 'interest', dwellMs: 9000});
    expect(res.status).toBe(201);
    expect(responseBody(res).signal).toBe('interest');
    expect(responseBody(res).dwellMs).toBe(9000);
  });

  test('GET feed maps rows with ranking facts', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'recipe-uuid-1',
          slug: 'soup',
          visibility: 'public',
          title: 'Soup',
          description: null,
          servings: 4,
          prep_time_min: null,
          cook_time_min: null,
          image_url: null,
          updated_at: '2026-11-21T00:00:00.000Z',
          author_display_name: 'Viewer',
          tags: [],
          calories: null,
          protein_g: null,
          carbs_g: null,
          fat_g: null,
          fiber_g: null,
          sugar_g: null,
          sodium_mg: null,
          prepared_weight_g: null,
          satiety_score: null,
          nutrition_status: 'missing',
          nutrition_disclaimer: null,
          nutrition_updated_at: null,
          community_rating_average: null,
          community_rating_count: 0,
          author_id: 'author-uuid-1',
          discovery_score: 3,
          from_followee: 1,
          saved_by_followee: 0,
        },
      ]),
    );
    const res = await request(getApp())
      .get('/api/discovery/feed')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toHaveLength(1);
    expect(responseBody(res)[0].authorId).toBe('author-uuid-1');
    expect(responseBody(res)[0].discoveryScore).toBe(3);
    expect(responseBody(res)[0].fromFollowee).toBe(true);
    expect(responseBody(res)[0].savedByFollowee).toBe(false);
  });

  test('GET saved lists saved recipes with full card data', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          user_id: 'user-uuid-1',
          recipe_id: 'recipe-uuid-1',
          created_at: '2026-11-21T00:00:00.000Z',
          id: 'recipe-uuid-1',
          slug: 'soup',
          visibility: 'public',
          title: 'Soup',
          description: null,
          servings: 4,
          yield_text: null,
          prep_time_min: null,
          cook_time_min: null,
          image_url: null,
          updated_at: '2026-11-21T00:00:00.000Z',
          author_display_name: 'Viewer',
          tags: [],
          calories: null,
          protein_g: null,
          carbs_g: null,
          fat_g: null,
          fiber_g: null,
          sugar_g: null,
          sodium_mg: null,
          prepared_weight_g: null,
          satiety_score: null,
          nutrition_status: 'missing',
          nutrition_disclaimer: null,
          nutrition_updated_at: null,
          community_rating_average: null,
          community_rating_count: 0,
        },
      ]),
    );
    const res = await request(getApp())
      .get('/api/discovery/saved')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual([
      {
        userId: 'user-uuid-1',
        recipeId: 'recipe-uuid-1',
        createdAt: '2026-11-21T00:00:00.000Z',
        visibility: 'public',
        slug: 'soup',
        title: 'Soup',
        description: null,
        servings: 4,
        yieldText: null,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
        imageUrl: null,
        authorDisplayName: 'Viewer',
        updatedAt: '2026-11-21T00:00:00.000Z',
        tags: [],
        satietyScore: null,
        nutritionStatus: 'missing',
        calories: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
        fiberG: null,
        communityRating: null,
      },
    ]);
  });

  test('DELETE saved returns 204 when a save was removed', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 1});
    const res = await request(getApp())
      .delete('/api/discovery/saved/recipe-uuid-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(204);
  });

  test('PUT hidden returns 201 with the hide', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          user_id: 'user-uuid-1',
          recipe_id: 'recipe-uuid-1',
          created_at: '2026-11-21T00:00:00.000Z',
        },
      ]),
    );
    const res = await request(getApp())
      .put('/api/discovery/hidden/recipe-uuid-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(201);
    expect(responseBody(res)).toEqual({
      userId: 'user-uuid-1',
      recipeId: 'recipe-uuid-1',
      createdAt: '2026-11-21T00:00:00.000Z',
    });
  });

  test('DELETE hidden returns 204 when a hide was removed', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 1});
    const res = await request(getApp())
      .delete('/api/discovery/hidden/recipe-uuid-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(204);
  });

  test('DELETE hidden returns 404 when the recipe was not hidden', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 0});
    const res = await request(getApp())
      .delete('/api/discovery/hidden/recipe-uuid-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('GET following lists follows', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          follower_id: 'user-uuid-1',
          followee_id: 'viewer-uuid',
          followee_email: 'viewer@example.com',
          followee_display_name: 'Viewer',
          created_at: '2026-11-21T00:00:00.000Z',
        },
      ]),
    );
    const res = await request(getApp())
      .get('/api/discovery/following')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual([
      {
        followerId: 'user-uuid-1',
        followeeId: 'viewer-uuid',
        followeeEmail: 'viewer@example.com',
        followeeDisplayName: 'Viewer',
        createdAt: '2026-11-21T00:00:00.000Z',
      },
    ]);
  });

  test('PUT following returns 404 for an unknown user', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .put('/api/discovery/following/ghost-uuid')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('PUT following returns 201 with the follow', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'viewer-uuid', email: 'viewer@example.com', display_name: 'Viewer'},
        ]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            follower_id: 'user-uuid-1',
            followee_id: 'viewer-uuid',
            created_at: '2026-11-21T00:00:00.000Z',
          },
        ]),
      );
    const res = await request(getApp())
      .put('/api/discovery/following/viewer-uuid')
      .set('Authorization', AUTH);
    expect(res.status).toBe(201);
    expect(responseBody(res).followeeId).toBe('viewer-uuid');
  });

  test('DELETE following returns 204 when a follow was removed', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 1});
    const res = await request(getApp())
      .delete('/api/discovery/following/viewer-uuid')
      .set('Authorization', AUTH);
    expect(res.status).toBe(204);
  });

  test('DELETE following returns 404 when the user was not followed', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue({...makeQueryResult([]), rowCount: 0});
    const res = await request(getApp())
      .delete('/api/discovery/following/viewer-uuid')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('POST signals without dwellMs records a null dwell', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'signal-uuid-1',
          user_id: 'user-uuid-1',
          recipe_id: 'recipe-uuid-1',
          signal: 'disinterest',
          dwell_ms: null,
          created_at: '2026-11-21T00:00:00.000Z',
        },
      ]),
    );
    const res = await request(getApp())
      .post('/api/discovery/signals/recipe-uuid-1')
      .set('Authorization', AUTH)
      .send({signal: 'disinterest'});
    expect(res.status).toBe(201);
    expect(responseBody(res).dwellMs).toBeNull();
  });
});
