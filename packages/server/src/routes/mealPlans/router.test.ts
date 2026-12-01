import request from 'supertest';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {
  mealPlanRow,
  accessibleRecipeRow,
} from '../../test/fixtures/mealQueryRows.js';
import {
  emptyShareGrant,
  installLoadMealPlanDetailRecipeMock,
  mealPlanInput,
  PLAN_ID,
  RECIPE_ID,
} from '../../test/mealQueryMock.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {mockBillingPlan} from '../../test/mockBilling.js';
import {responseBody} from '../../test/responseBody.js';

import {createMealPlansRouter} from './router.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

describe('createMealPlansRouter', () => {
  test('exports meal plan routes on app', () => {
    expect(createMealPlansRouter(mockQuery)).toBeDefined();
  });
});

describe('GET /meal-plans', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('returns empty list', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .get('/api/meal-plans')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual([]);
  });

  test('returns 401 without auth', async () => {
    const res = await request(getApp()).get('/api/meal-plans');
    expect(res.status).toBe(401);
  });
});

describe('GET /meal-plans/:id', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('returns plan detail', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    installLoadMealPlanDetailRecipeMock(mockQuery);

    const res = await request(getApp())
      .get(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res).title).toBe('This week');
    // The updatedAt in the body is the optimistic-concurrency token for
    // PUT (#384); it is also exposed as the ETag for If-Match.
    expect(responseBody(res).updatedAt).toBe('2024-01-01T00:00:00.000Z');
    expect(res.headers['etag']).toBe('"2024-01-01T00:00:00.000Z"');
  });

  test('returns 404 when plan missing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .get(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });
});

describe('POST /meal-plans', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('creates meal plan', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('insert into meal_plans')) {
        return Promise.resolve(makeQueryResult([{id: PLAN_ID}]));
      }
      if (sql.includes('insert into meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'entry-1',
            meal_plan_id: PLAN_ID,
            sort_order: 0,
            quantity: 1,
            meal_id: null,
            recipe_id: RECIPE_ID,
            servings: 4,
          },
        ]));
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([
          {
            goal_calories_min: null,
            goal_calories_max: null,
            goal_protein_g_min: null,
            goal_protein_g_max: null,
            goal_carbs_g_min: null,
            goal_carbs_g_max: null,
            goal_fat_g_min: null,
            goal_fat_g_max: null,
            goal_satiety_score_min: null,
            goal_satiety_score_max: null,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const res = await request(getApp())
      .post('/api/meal-plans')
      .set('Authorization', 'Bearer valid-token')
      .send(mealPlanInput);

    expect(res.status).toBe(201);
    expect(responseBody(res).id).toBe(PLAN_ID);
  });

  test('returns 400 for invalid body', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/meal-plans')
      .set('Authorization', 'Bearer valid-token')
      .send({title: ''});

    expect(res.status).toBe(400);
  });

  test('returns 400 for an impossible calendar date', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/meal-plans')
      .set('Authorization', 'Bearer valid-token')
      .send({...mealPlanInput, startsOn: '2026-02-31', endsOn: '2026-03-05'});

    expect(res.status).toBe(400);
  });

  test('returns 400 when endsOn is before startsOn', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/meal-plans')
      .set('Authorization', 'Bearer valid-token')
      .send({...mealPlanInput, startsOn: '2026-01-07', endsOn: '2026-01-01'});

    expect(res.status).toBe(400);
  });

  test('returns 400 when recipe is inaccessible', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(emptyShareGrant);

    const res = await request(getApp())
      .post('/api/meal-plans')
      .set('Authorization', 'Bearer valid-token')
      .send(mealPlanInput);

    expect(res.status).toBe(400);
  });
});

describe('PUT /meal-plans/:id', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  // Full successful-replace mock whose stored plan carries the given
  // updated_at, for the optimistic-concurrency cases (#384).
  const installReplacePlanMock = (storedUpdatedAt: string) => {
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('select id, updated_at from meal_plans where id')) {
        return Promise.resolve(makeQueryResult([{id: PLAN_ID, updated_at: storedUpdatedAt}]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('update meal_plans')) {
        return Promise.resolve({...makeQueryResult([]), rowCount: 1});
      }
      if (
        sql.includes('delete from meal_plan_entries') ||
        sql.includes('insert into meal_plan_entries')
      ) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'entry-1',
            meal_plan_id: PLAN_ID,
            sort_order: 0,
            quantity: 1,
            meal_id: null,
            recipe_id: RECIPE_ID,
            servings: 4,
          },
        ]));
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([
          {
            goal_calories_min: null,
            goal_calories_max: null,
            goal_protein_g_min: null,
            goal_protein_g_max: null,
            goal_carbs_g_min: null,
            goal_carbs_g_max: null,
            goal_fat_g_min: null,
            goal_fat_g_max: null,
            goal_satiety_score_min: null,
            goal_satiety_score_max: null,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);
  };

  test('updates meal plan', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('select id, updated_at from meal_plans where id')) {
        return Promise.resolve(makeQueryResult([{id: PLAN_ID}]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (
        sql.includes('update meal_plans') ||
        sql.includes('delete from meal_plan_entries') ||
        sql.includes('insert into meal_plan_entries')
      ) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'entry-1',
            meal_plan_id: PLAN_ID,
            sort_order: 0,
            quantity: 1,
            meal_id: null,
            recipe_id: RECIPE_ID,
            servings: 4,
          },
        ]));
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([
          {
            goal_calories_min: null,
            goal_calories_max: null,
            goal_protein_g_min: null,
            goal_protein_g_max: null,
            goal_carbs_g_min: null,
            goal_carbs_g_max: null,
            goal_fat_g_min: null,
            goal_fat_g_max: null,
            goal_satiety_score_min: null,
            goal_satiety_score_max: null,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send(mealPlanInput);

    expect(res.status).toBe(200);
    expect(responseBody(res).id).toBe(PLAN_ID);
  });

  test('updates meal plan when the If-Match token is current (#384)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    installReplacePlanMock('2024-01-01T00:00:00.000Z');

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .set('If-Match', '"2024-01-01T00:00:00.000Z"')
      .send(mealPlanInput);

    expect(res.status).toBe(200);
    expect(responseBody(res).id).toBe(PLAN_ID);
  });

  test('updates meal plan when any If-Match candidate matches (#384)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    installReplacePlanMock('2024-01-01T00:00:00.000Z');

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .set('If-Match', '"2023-06-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z"')
      .send(mealPlanInput);

    expect(res.status).toBe(200);
    expect(responseBody(res).id).toBe(PLAN_ID);
  });

  test('updates meal plan when an If-Match list mixes a malformed and the current candidate (#384)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    installReplacePlanMock('2024-01-01T00:00:00.000Z');

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .set('If-Match', '"not-a-date", "2024-01-01T00:00:00.000Z"')
      .send(mealPlanInput);

    expect(res.status).toBe(200);
    expect(responseBody(res).id).toBe(PLAN_ID);
  });

  test('returns 409 and writes nothing when the If-Match token is stale (#384)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: PLAN_ID, updated_at: '2024-01-01T00:00:00.000Z'}]),
    );

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .set('If-Match', '"2023-06-01T00:00:00.000Z"')
      .send(mealPlanInput);

    expect(res.status).toBe(409);
    expect(responseBody(res)).toEqual({
      error: 'Meal plan has been modified since it was loaded',
    });
    const writes = mockQuery.mock.calls.filter(args =>
      /update meal_plans|delete from meal_plan_entries|insert into meal_plan_entries/.test(
        String(args[0]),
      ),
    );
    expect(writes).toEqual([]);
  });

  test('returns 409 when the expectedUpdatedAt body field is stale (#384)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: PLAN_ID, updated_at: '2024-01-01T00:00:00.000Z'}]),
    );

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({...mealPlanInput, expectedUpdatedAt: '2023-06-01T00:00:00.000Z'});

    expect(res.status).toBe(409);
    expect(responseBody(res)).toEqual({
      error: 'Meal plan has been modified since it was loaded',
    });
  });

  test('updates meal plan when the expectedUpdatedAt body field is current (#384)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    installReplacePlanMock('2024-01-01T00:00:00.000Z');

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({...mealPlanInput, expectedUpdatedAt: '2024-01-01T00:00:00.000Z'});

    expect(res.status).toBe(200);
    expect(responseBody(res).id).toBe(PLAN_ID);
  });

  test('returns 400 for invalid body', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({title: ''});

    expect(res.status).toBe(400);
  });

  test('returns 400 for an impossible calendar date', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({...mealPlanInput, startsOn: '2026-02-31', endsOn: '2026-03-05'});

    expect(res.status).toBe(400);
  });

  test('returns 400 when endsOn is before startsOn', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({...mealPlanInput, startsOn: '2026-01-07', endsOn: '2026-01-01'});

    expect(res.status).toBe(400);
  });

  test('returns 404 when plan missing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send(mealPlanInput);

    expect(res.status).toBe(404);
  });

  test('returns 400 when entry validation fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: PLAN_ID}]))
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce(emptyShareGrant);

    const res = await request(getApp())
      .put(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token')
      .send({
        title: 'Week',
        entries: [{recipeId: RECIPE_ID}, {recipeId: RECIPE_ID}],
      });

    expect(res.status).toBe(400);
  });
});

describe('DELETE /meal-plans/:id', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('deletes meal plan', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce({...makeQueryResult([]), rowCount: 1});

    const res = await request(getApp())
      .delete(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(204);
  });

  test('returns 404 when plan missing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0});

    const res = await request(getApp())
      .delete(`/api/meal-plans/${PLAN_ID}`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });
});

describe('GET /meal-plans/:id/shopping-list', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('returns shopping list lines', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    installLoadMealPlanDetailRecipeMock(mockQuery);
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'entry-1',
            meal_plan_id: PLAN_ID,
            sort_order: 0,
            quantity: 1,
            meal_id: null,
            recipe_id: RECIPE_ID,
            servings: 4,
          },
        ]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([
          {
            goal_calories_min: null,
            goal_calories_max: null,
            goal_protein_g_min: null,
            goal_protein_g_max: null,
            goal_carbs_g_min: null,
            goal_carbs_g_max: null,
            goal_fat_g_min: null,
            goal_fat_g_max: null,
            goal_satiety_score_min: null,
            goal_satiety_score_max: null,
          },
        ]));
      }
      if (sql.includes('from ingredients')) {
        return Promise.resolve(makeQueryResult([
          {name: 'Flour', quantity: 2, unit: 'cups', is_optional: false},
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const res = await request(getApp())
      .get(`/api/meal-plans/${PLAN_ID}/shopping-list`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res)[0].name).toBe('Flour');
  });

  test('returns 404 when plan missing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .get(`/api/meal-plans/${PLAN_ID}/shopping-list`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });
});
