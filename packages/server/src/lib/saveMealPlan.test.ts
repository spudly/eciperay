import {jest} from '@jest/globals';
import type {QueryResult} from 'pg';

import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {
  accessibleRecipeRow,
  MEAL_ID,
  mealPlanRow,
} from '../test/fixtures/mealQueryRows.js';
import {
  emptyShareGrant,
  mealPlanInput,
  nutritionGoalsRow,
  PLAN_ID,
  RECIPE_ID,
  USER_ID,
} from '../test/mealQueryMock.js';
import {createMockQuery} from '../test/mockQuery.js';

type MockClient = {
  query: jest.Mock<(text: string, params?: unknown[]) => Promise<QueryResult>>;
  release: jest.Mock<() => void>;
};

const mockRelease = jest.fn<() => void>();
const mockConnect = jest.fn<() => Promise<MockClient>>();
const mockPoolQuery =
  jest.fn<(text: string, params?: unknown[]) => Promise<QueryResult>>();

// The default-query save paths run through the pool (runTransactional
// opens a transaction only for the real pool query), so the pool is
// mocked to exercise BEGIN/COMMIT/ROLLBACK behavior. Tests that inject
// their own query function never touch it.
jest.unstable_mockModule('../db/pool.js', () => ({
  default: {connect: mockConnect, query: mockPoolQuery},
}));

const {deleteMealPlan, replaceMealPlan, saveNewMealPlan} =
  await import('./saveMealPlan.js');

describe('saveNewMealPlan', () => {
  test('creates plan with recipe entry', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([
          {
            id: RECIPE_ID,
            user_id: USER_ID,
            visibility: 'private',
            share_token_hash: null,
            version_id: 'version-1',
            servings: 4,
            title: 'Soup',
            image_url: null,
            calories: null,
            protein_g: null,
            carbs_g: null,
            fat_g: null,
            fiber_g: null,
            sugar_g: null,
            sodium_mg: null,
            prepared_weight_g: null,
            satiety_score: null,
            nutrition_status: null,
            step_timing_status: 'ready',
          },
        ]));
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

    const result = await saveNewMealPlan(USER_ID, mealPlanInput, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.id).toBe(PLAN_ID);
  });

  test('a zero-cook entry falls back to the recipe servings for eat (#540)', async () => {
    const mockQuery = createMockQuery();
    let entryInsertParams: unknown[] | undefined;
    mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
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
        entryInsertParams = params;
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'entry-1',
              meal_plan_id: PLAN_ID,
              sort_order: 0,
              quantity: 1,
              meal_id: null,
              recipe_id: RECIPE_ID,
              servings: 0,
            },
          ]),
        );
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await saveNewMealPlan(
      USER_ID,
      {title: 'Week', entries: [{recipeId: RECIPE_ID, servingsToCook: 0}]},
      mockQuery,
    );
    if ('error' in result) {
      throw new Error(result.error);
    }
    // Entry insert params: [planId, sortOrder, quantity, recipeId, cook, eat, day].
    expect(entryInsertParams?.[4]).toBe(0);
    expect(entryInsertParams?.[5]).toBe(accessibleRecipeRow.servings);
  });

  test('persists servings-to-cook and servings-to-eat distinctly (#363)', async () => {
    const mockQuery = createMockQuery();
    let entryInsertParams: unknown[] | undefined;
    mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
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
        entryInsertParams = params;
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
            servings: 8,
            servings_to_eat: 2,
          },
        ]));
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await saveNewMealPlan(
      USER_ID,
      {
        title: 'Week',
        entries: [
          {
            recipeId: RECIPE_ID,
            quantity: 1,
            servingsToCook: 8,
            servingsToEat: 2,
            day: '2026-11-17',
          },
        ],
      },
      mockQuery,
    );
    if ('error' in result) {
      throw new Error(result.error);
    }
    // Insert params: [planId, sortOrder, quantity, recipeId, cook, eat, day].
    expect(entryInsertParams?.slice(4)).toEqual([8, 2, '2026-11-17']);
    expect(result.plan.entries[0]).toEqual(
      expect.objectContaining({servingsToCook: 8, servingsToEat: 2}),
    );
  });

  test('rejects missing meal reference', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const result = await saveNewMealPlan(
      USER_ID,
      {title: 'Week', entries: [{mealId: MEAL_ID}]},
      mockQuery,
    );
    expect(result).toEqual({error: `Meal not found: ${MEAL_ID}`, status: 400});
  });

  test('rejects duplicate recipe entries', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce(emptyShareGrant);
    const result = await saveNewMealPlan(
      USER_ID,
      {title: 'Week', entries: [{recipeId: RECIPE_ID}, {recipeId: RECIPE_ID}]},
      mockQuery,
    );
    expect(result).toEqual({error: 'Duplicate recipe in plan', status: 400});
  });

  test('rejects inaccessible recipe entries', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(emptyShareGrant);
    const result = await saveNewMealPlan(
      USER_ID,
      {title: 'Week', entries: [{recipeId: RECIPE_ID}]},
      mockQuery,
    );
    expect(result).toEqual({
      error: `Recipe not found or not accessible: ${RECIPE_ID}`,
      status: 400,
    });
  });

  test('returns 500 when created plan cannot be loaded', async () => {
    const mockQuery = createMockQuery();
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
        return Promise.resolve(makeQueryResult([]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);
    const result = await saveNewMealPlan(USER_ID, mealPlanInput, mockQuery);
    expect(result).toEqual({error: 'Failed to load meal plan', status: 500});
  });

  test('rejects duplicate meal entries', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([{id: MEAL_ID}]));
    const result = await saveNewMealPlan(
      USER_ID,
      {title: 'Week', entries: [{mealId: MEAL_ID}, {mealId: MEAL_ID}]},
      mockQuery,
    );
    expect(result).toEqual({error: 'Duplicate meal in plan', status: 400});
  });
});

describe('replaceMealPlan', () => {
  test('returns 404 when plan missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const result = await replaceMealPlan(
      PLAN_ID,
      USER_ID,
      mealPlanInput,
      mockQuery,
    );
    expect(result).toEqual({error: 'Meal plan not found', status: 404});
  });

  test('returns validation errors from resolveEntries', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: PLAN_ID}]))
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce(emptyShareGrant);
    const result = await replaceMealPlan(
      PLAN_ID,
      USER_ID,
      {title: 'Week', entries: [{recipeId: RECIPE_ID}, {recipeId: RECIPE_ID}]},
      mockQuery,
    );
    expect(result).toEqual({error: 'Duplicate recipe in plan', status: 400});
  });

  test('returns 500 when updated plan cannot be loaded', async () => {
    const mockQuery = createMockQuery();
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
        return Promise.resolve(makeQueryResult([]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);
    const result = await replaceMealPlan(
      PLAN_ID,
      USER_ID,
      mealPlanInput,
      mockQuery,
    );
    expect(result).toEqual({error: 'Failed to load meal plan', status: 500});
  });

  test('updates existing plan', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('select id, updated_at from meal_plans where id')) {
        return Promise.resolve(makeQueryResult([{id: PLAN_ID}]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([
          {
            id: RECIPE_ID,
            user_id: USER_ID,
            visibility: 'private',
            share_token_hash: null,
            version_id: 'version-1',
            servings: 4,
            title: 'Soup',
            image_url: null,
            calories: null,
            protein_g: null,
            carbs_g: null,
            fat_g: null,
            fiber_g: null,
            sugar_g: null,
            sodium_mg: null,
            prepared_weight_g: null,
            satiety_score: null,
            nutrition_status: null,
            step_timing_status: 'ready',
          },
        ]));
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

    const result = await replaceMealPlan(
      PLAN_ID,
      USER_ID,
      mealPlanInput,
      mockQuery,
    );
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.id).toBe(PLAN_ID);
  });

  test('returns 409 and writes no entries when the conditional update matches no row (#384)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('select id, updated_at from meal_plans where id')) {
        return Promise.resolve(makeQueryResult([
          {id: PLAN_ID, updated_at: '2024-01-01T00:00:00.000Z'},
        ]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('update meal_plans')) {
        // A concurrent write landed after the early token check: the
        // version predicate no longer matches.
        return Promise.resolve({...makeQueryResult([]), rowCount: 0});
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await replaceMealPlan(
      PLAN_ID,
      USER_ID,
      {...mealPlanInput, expectedUpdatedAt: '2024-01-01T00:00:00.000Z'},
      mockQuery,
    );
    expect(result).toEqual({
      error: 'Meal plan has been modified since it was loaded',
      status: 409,
    });
    const entryWrites = mockQuery.mock.calls.filter(([sql]) =>
      /delete from meal_plan_entries|insert into meal_plan_entries/.test(
        sql,
      ),
    );
    expect(entryWrites).toEqual([]);
  });

  test('matches a current token against a sub-millisecond stored timestamp (#384)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('select id, updated_at from meal_plans where id')) {
        return Promise.resolve(makeQueryResult([
          {id: PLAN_ID, updated_at: '2024-01-01T00:00:00.123456Z'},
        ]));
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
        return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    // The API token carries millisecond precision (.123Z) while the
    // stored timestamptz carries microseconds (.123456Z); they name the
    // same version and the write must succeed.
    const result = await replaceMealPlan(
      PLAN_ID,
      USER_ID,
      {...mealPlanInput, expectedUpdatedAt: '2024-01-01T00:00:00.123Z'},
      mockQuery,
    );
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.id).toBe(PLAN_ID);
    // The UPDATE itself must compare at millisecond precision — with raw
    // equality the sub-millisecond stored value would match no row.
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      sql.includes('update meal_plans'),
    );
    expect(String(updateCall?.[0])).toContain(
      "date_trunc('milliseconds', updated_at) = ANY($7::timestamptz[])",
    );
    expect(updateCall?.[1]).toContainEqual(['2024-01-01T00:00:00.123Z']);
    // The version must strictly advance on every replace: a plain now()
    // landing in the same millisecond as the previous write would
    // reissue the same token, and a stale token could then match again.
    expect(String(updateCall?.[0])).toContain(
      "greatest(now(), date_trunc('milliseconds', updated_at) + interval '1 millisecond')",
    );
  });
});

describe('deleteMealPlan', () => {
  test('returns 404 when plan missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0});
    const result = await deleteMealPlan(PLAN_ID, USER_ID, mockQuery);
    expect(result).toEqual({error: 'Meal plan not found', status: 404});
  });

  test('deletes plan', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce({...makeQueryResult([]), rowCount: 1});
    const result = await deleteMealPlan(PLAN_ID, USER_ID, mockQuery);
    expect(result).toEqual({ok: true});
  });
});

describe('saveNewMealPlan meal entries', () => {
  test('creates plan with saved meal reference', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
      if (sql.includes('from meals where id = $1 and user_id')) {
        return Promise.resolve(makeQueryResult([{id: MEAL_ID}]));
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
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meals') && params?.[0] === MEAL_ID) {
        return Promise.resolve(makeQueryResult([
          {
            id: MEAL_ID,
            user_id: USER_ID,
            title: 'Sunday Dinner',
            notes: null,
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        ]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([]));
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
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await saveNewMealPlan(
      USER_ID,
      {title: 'Week', entries: [{mealId: MEAL_ID}]},
      mockQuery,
    );
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.id).toBe(PLAN_ID);
  });
});

describe('saveMealPlan on the default query path (transactions)', () => {
  const planEntryRow = {
    id: 'entry-1',
    meal_plan_id: PLAN_ID,
    sort_order: 0,
    quantity: 1,
    meal_id: null,
    recipe_id: RECIPE_ID,
    servings: 4,
  };

  // Queries that run outside the transaction (the replace existence
  // check and entry resolution) go through the pool's shared query.
  const installPoolRouting = () => {
    mockPoolQuery.mockImplementation((text: string) => {
      if (text.includes('select id, updated_at from meal_plans')) {
        return Promise.resolve(makeQueryResult([{id: PLAN_ID}]));
      }
      if (text.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (text.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      return Promise.resolve(makeQueryResult([]));
    });
  };

  type TxClientOptions = {
    failEntryInsert?: boolean;
    planRowMissing?: boolean;
    failPlanSelect?: boolean;
  };

  const makeTxClient = (options: TxClientOptions = {}): MockClient => {
    const query =
      jest.fn<(text: string, params?: unknown[]) => Promise<QueryResult>>();
    query.mockImplementation((text: string) => {
      if (text === 'BEGIN' || text === 'COMMIT' || text === 'ROLLBACK') {
        return Promise.resolve(makeQueryResult([]));
      }
      if (text.includes('insert into meal_plan_entries')) {
        if (options.failEntryInsert) {
          return Promise.reject(new Error('entry insert failed'));
        }
        return Promise.resolve(makeQueryResult([]));
      }
      if (text.includes('insert into meal_plans')) {
        return Promise.resolve(makeQueryResult([{id: PLAN_ID}]));
      }
      if (
        text.includes('update meal_plans') ||
        text.includes('delete from meal_plan_entries')
      ) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (text.includes('from meal_plans') && text.includes('where id =')) {
        if (options.failPlanSelect) {
          return Promise.reject(new Error('read-back failed'));
        }
        return Promise.resolve(
          makeQueryResult(options.planRowMissing ? [] : [mealPlanRow]),
        );
      }
      if (text.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([planEntryRow]));
      }
      if (text.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (text.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (text.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    });
    return {query, release: mockRelease};
  };

  const calledSql = (client: MockClient): string[] =>
    client.query.mock.calls.map(([text]) => text);

  beforeEach(() => {
    mockConnect.mockReset();
    mockPoolQuery.mockReset();
    mockRelease.mockReset();
  });

  test('create commits plan, entries, and read-back on one client', async () => {
    installPoolRouting();
    const client = makeTxClient();
    mockConnect.mockResolvedValue(client);
    const result = await saveNewMealPlan(USER_ID, mealPlanInput);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.id).toBe(PLAN_ID);
    const sql = calledSql(client);
    expect(sql[0]).toBe('BEGIN');
    expect(sql.at(-1)).toBe('COMMIT');
    expect(sql).not.toContain('ROLLBACK');
    expect(mockRelease).toHaveBeenCalledTimes(1);
    // No write escaped the transaction onto the shared pool.
    expect(
      mockPoolQuery.mock.calls.some(([text]) => text.includes('insert into')),
    ).toBe(false);
  });

  test('create rolls back when an entry insert fails', async () => {
    installPoolRouting();
    const client = makeTxClient({failEntryInsert: true});
    mockConnect.mockResolvedValue(client);
    await expect(saveNewMealPlan(USER_ID, mealPlanInput)).rejects.toThrow(
      'entry insert failed',
    );
    const sql = calledSql(client);
    expect(sql[0]).toBe('BEGIN');
    expect(sql).toContain('ROLLBACK');
    expect(sql).not.toContain('COMMIT');
    expect(mockRelease).toHaveBeenCalledTimes(1);
    // The read-back runs inside the transaction, so it is never attempted.
    expect(sql.some(text => text.includes('from meal_plans'))).toBe(false);
  });

  test('replace commits update, delete, inserts, and read-back on one client', async () => {
    installPoolRouting();
    const client = makeTxClient();
    mockConnect.mockResolvedValue(client);
    const result = await replaceMealPlan(PLAN_ID, USER_ID, mealPlanInput);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.id).toBe(PLAN_ID);
    const sql = calledSql(client);
    expect(sql[0]).toBe('BEGIN');
    expect(sql.at(-1)).toBe('COMMIT');
    expect(sql).not.toContain('ROLLBACK');
    expect(mockRelease).toHaveBeenCalledTimes(1);
    expect(
      mockPoolQuery.mock.calls.some(([text]) =>
        text.includes('update meal_plans'),
      ),
    ).toBe(false);
  });

  test('replace rolls back when an entry insert fails after the delete', async () => {
    installPoolRouting();
    const client = makeTxClient({failEntryInsert: true});
    mockConnect.mockResolvedValue(client);
    await expect(
      replaceMealPlan(PLAN_ID, USER_ID, mealPlanInput),
    ).rejects.toThrow('entry insert failed');
    const sql = calledSql(client);
    expect(sql[0]).toBe('BEGIN');
    const updateAt = sql.findIndex(text => text.includes('update meal_plans'));
    const deleteAt = sql.findIndex(text =>
      text.includes('delete from meal_plan_entries'),
    );
    const insertAt = sql.findIndex(text =>
      text.includes('insert into meal_plan_entries'),
    );
    expect(updateAt).toBeGreaterThan(-1);
    expect(deleteAt).toBeGreaterThan(updateAt);
    expect(insertAt).toBeGreaterThan(deleteAt);
    expect(sql).toContain('ROLLBACK');
    expect(sql).not.toContain('COMMIT');
    expect(mockRelease).toHaveBeenCalledTimes(1);
    expect(sql.some(text => text.includes('from meal_plans'))).toBe(false);
  });

  test('create rolls back and returns 500 when the read-back finds no plan', async () => {
    installPoolRouting();
    const client = makeTxClient({planRowMissing: true});
    mockConnect.mockResolvedValue(client);
    const result = await saveNewMealPlan(USER_ID, mealPlanInput);
    expect(result).toEqual({error: 'Failed to load meal plan', status: 500});
    const sql = calledSql(client);
    expect(sql[0]).toBe('BEGIN');
    // The writes themselves succeeded before the read-back came up empty.
    expect(sql.some(text => text.includes('insert into meal_plans'))).toBe(
      true,
    );
    expect(
      sql.some(text => text.includes('insert into meal_plan_entries')),
    ).toBe(true);
    expect(sql).toContain('ROLLBACK');
    expect(sql).not.toContain('COMMIT');
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test('create rolls back when the read-back query throws', async () => {
    installPoolRouting();
    const client = makeTxClient({failPlanSelect: true});
    mockConnect.mockResolvedValue(client);
    await expect(saveNewMealPlan(USER_ID, mealPlanInput)).rejects.toThrow(
      'read-back failed',
    );
    const sql = calledSql(client);
    expect(sql).toContain('ROLLBACK');
    expect(sql).not.toContain('COMMIT');
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test('replace rolls back and returns 500 when the read-back finds no plan', async () => {
    installPoolRouting();
    const client = makeTxClient({planRowMissing: true});
    mockConnect.mockResolvedValue(client);
    const result = await replaceMealPlan(PLAN_ID, USER_ID, mealPlanInput);
    expect(result).toEqual({error: 'Failed to load meal plan', status: 500});
    const sql = calledSql(client);
    expect(sql[0]).toBe('BEGIN');
    // The writes themselves succeeded before the read-back came up empty.
    expect(sql.some(text => text.includes('update meal_plans'))).toBe(true);
    expect(
      sql.some(text => text.includes('delete from meal_plan_entries')),
    ).toBe(true);
    expect(
      sql.some(text => text.includes('insert into meal_plan_entries')),
    ).toBe(true);
    expect(sql).toContain('ROLLBACK');
    expect(sql).not.toContain('COMMIT');
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });
});
