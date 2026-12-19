import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {
  MEAL_ID,
  PLAN_ID,
  RECIPE_ID,
  USER_ID,
  accessibleRecipeRow,
  mealIngredientRow,
  mealPlanRow,
  mealRow,
} from '../test/fixtures/mealQueryRows.js';
import {createMockQuery} from '../test/mockQuery.js';

import {loadMealPlanDetail} from './loadMealPlanDetail.js';

const emptyShareGrant = {...makeQueryResult([]), rowCount: 0};

const nutritionGoalsRow = {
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
};

describe('loadMealPlanDetail', () => {
  test('returns the entry day as a YYYY-MM-DD string (#539)', async () => {
    const mockQuery = createMockQuery();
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
            servings_to_eat: 4,
            // pg returns DATE columns as JS Date objects (local midnight).
            day: new Date(2026, 10, 17),
          },
          {
            id: 'entry-2',
            meal_plan_id: PLAN_ID,
            sort_order: 1,
            quantity: 1,
            meal_id: null,
            recipe_id: RECIPE_ID,
            servings: 4,
            servings_to_eat: 4,
            day: null,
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
        return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.entries[0]?.day).toBe('2026-11-17');
    expect(plan?.entries[1]?.day).toBeNull();
  });

  test('returns null when plan is missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    await expect(
      loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery),
    ).resolves.toBeNull();
  });

  test('loads recipe entry on plan', async () => {
    const mockQuery = createMockQuery();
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
      if (sql.includes('from meals')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.title).toBe('This week');
    expect(plan?.entries).toHaveLength(1);
    expect(plan?.entries[0]?.type).toBe('recipe');
    expect(plan?.entries[0]?.title).toBe('Soup');
    expect(plan?.entries[0]).toEqual(
      expect.objectContaining({
        calories: 100,
        proteinG: 10,
        carbsG: 5,
        fatG: 2,
      }),
    );
  });

  test('scales recipe entry nutrition by servings-to-eat, not servings-to-cook (#363)', async () => {
    const mockQuery = createMockQuery();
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
            servings: 8,
            servings_to_eat: 2,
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
        return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    const entry = plan?.entries[0];
    expect(entry).toEqual(
      expect.objectContaining({
        type: 'recipe',
        servingsToCook: 8,
        servingsToEat: 2,
      }),
    );
    // Recipe is 100 cal per serving: eaten total is 2 x 100 = 200, not
    // the 800 the cooked servings would give. The plan range is 7 days
    // (2026-01-01 to 2026-01-07), so the per-day average divides by 7 —
    // and is label-rounded like every other nutrition value (#1271):
    // 200 / 7 = 28.57… presents as 29.
    expect(entry?.nutrition?.calories).toBe(200);
    expect(plan?.nutrition?.calories).toBe(200);
    expect(plan?.nutrition?.perDay?.calories).toBe(29);
  });

  test('eat 0 contributes nothing and eat 0.5 contributes half, with pg numeric strings parsed (#541)', async () => {
    // pg returns the numeric servings_to_eat column as a string.
    for (const [stored, expectedEat, expectedCalories] of [
      ['0', 0, 0],
      ['0.5', 0.5, 50],
    ] as const) {
      const mockQuery = createMockQuery();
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
              servings_to_eat: stored,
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
          return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
        }
        return Promise.resolve(makeQueryResult([]));
      }) as typeof mockQuery);

      const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
      const entry = plan?.entries[0];
      expect(entry).toEqual(
        expect.objectContaining({
          type: 'recipe',
          servingsToCook: 4,
          servingsToEat: expectedEat,
        }),
      );
      // Recipe is 100 cal per serving: eat scales the eaten total.
      expect(entry?.nutrition?.calories).toBe(expectedCalories);
      expect(plan?.nutrition?.calories).toBe(expectedCalories);
    }
  });

  test('loads meal entry on plan', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'entry-meal',
            meal_plan_id: PLAN_ID,
            sort_order: 0,
            quantity: 1,
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meals') && sql.includes('where id =')) {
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.entries[0]?.type).toBe('meal');
    expect(plan?.entries[0]?.title).toBe('Sunday Dinner');
    // The meal entry threads the meal's counts through (#498): this
    // fixture meal has no members at all, so both counts are zero.
    expect(plan?.entries[0]).toMatchObject({memberCount: 0, recipeCount: 0});
  });

  test('plan totals include a zero-cook direct ingredient on the eat basis (#540)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'entry-meal',
            meal_plan_id: PLAN_ID,
            sort_order: 0,
            quantity: 1,
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([
          {...mealIngredientRow, servings: 0, servings_to_eat: 2},
        ]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.entries[0]?.type).toBe('meal');
    // Meal nutrition: per-serving 200 cal × 2 eaten = 400, ready —
    // the plan total must carry it, not drop it as unavailable.
    expect(plan?.entries[0]?.nutrition).toMatchObject({
      calories: 400,
      status: 'ready',
    });
    expect(plan?.nutrition).toMatchObject({calories: 400, status: 'ready'});
  });

  test('skips missing meals and blank entry rows', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealPlanRow]));
      }
      if (sql.includes('from meal_plan_entries')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'entry-missing-meal',
            meal_plan_id: PLAN_ID,
            sort_order: 0,
            quantity: 1,
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
          {
            id: 'entry-blank',
            meal_plan_id: PLAN_ID,
            sort_order: 1,
            quantity: 1,
            meal_id: null,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meals') && sql.includes('where id =')) {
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.entries).toEqual([]);
  });

  test('nulls date-only fields when plan dates are missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([
          {...mealPlanRow, starts_on: null, ends_on: null},
        ]));
      }
      if (sql.includes('from meal_plan_entries')) {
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.startsOn).toBeNull();
    expect(plan?.endsOn).toBeNull();
  });

  test('formats Date-valued plan dates as date-only strings', async () => {
    // Regression (#251): node-postgres returns DATE columns as JS Date
    // objects, not strings — dateOnly must not call .slice on them.
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([
          {
            ...mealPlanRow,
            starts_on: new Date(2026, 0, 1),
            ends_on: new Date(2026, 0, 7),
          },
        ]));
      }
      if (sql.includes('from meal_plan_entries')) {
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.startsOn).toBe('2026-01-01');
    expect(plan?.endsOn).toBe('2026-01-07');
  });

  test('returns string timestamps when pg returns Date objects for the plan row', async () => {
    // Regression (#358/#360): node-postgres returns timestamptz columns
    // (created_at / updated_at) as JS Date objects, like the DATE columns
    // fixed in #252. The detail's declared createdAt / updatedAt are
    // strings — returning the raw Date objects leaves the same
    // type mismatch in the same row that threw in dateOnly.
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_plans') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([
          {
            ...mealPlanRow,
            starts_on: new Date(2026, 0, 1),
            ends_on: new Date(2026, 0, 7),
            created_at: new Date('2026-01-01T12:00:00.000Z'),
            updated_at: new Date('2026-01-02T12:00:00.000Z'),
          },
        ]));
      }
      if (sql.includes('from meal_plan_entries')) {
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.startsOn).toBe('2026-01-01');
    expect(plan?.endsOn).toBe('2026-01-07');
    expect(plan?.createdAt).toBe('2026-01-01T12:00:00.000Z');
    expect(plan?.updatedAt).toBe('2026-01-02T12:00:00.000Z');
  });

  test('defaults recipe entry servings from recipe row', async () => {
    const mockQuery = createMockQuery();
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
            servings: null,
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.entries[0]).toEqual(
      expect.objectContaining({
        type: 'recipe',
        servingsToCook: accessibleRecipeRow.servings,
        servingsToEat: accessibleRecipeRow.servings,
      }),
    );
  });

  test('defaults recipe entry servings to one when missing everywhere', async () => {
    const mockQuery = createMockQuery();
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
            servings: null,
          },
        ]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([{...accessibleRecipeRow, servings: null}]));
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.entries[0]).toEqual(
      expect.objectContaining({
        type: 'recipe',
        servingsToCook: 1,
        servingsToEat: 1,
      }),
    );
  });

  test('marks recipe entry accessLost when recipe is private to another user', async () => {
    const mockQuery = createMockQuery();
    const privateRecipe = {...accessibleRecipeRow, user_id: 'other-user'};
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
        return Promise.resolve(makeQueryResult([privateRecipe]));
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
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const plan = await loadMealPlanDetail(PLAN_ID, USER_ID, mockQuery);
    expect(plan?.entries[0]).toEqual(
      expect.objectContaining({type: 'recipe', accessLost: true}),
    );
  });
  test('runs a constant number of queries regardless of entry and member count (#958)', async () => {
    // Regression for the serial per-entry pattern: the old
    // implementation called loadMealDetail once per meal entry and
    // loadAccessibleRecipe + loadRecipeRowIgnoringAccess +
    // userHasShareAccess once per recipe entry. The detail path must
    // issue the same small set of batched queries however many entries
    // (and meal members) the plan has.
    const buildMock = (mealIds: string[]) => {
      const mockQuery = createMockQuery();
      mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
        if (sql.includes('from meal_plan_entries')) {
          return Promise.resolve(
            makeQueryResult([
              ...mealIds.map((mealId, i) => ({
                id: `entry-meal-${i}`,
                meal_plan_id: PLAN_ID,
                sort_order: i,
                quantity: 1,
                meal_id: mealId,
                recipe_id: null,
                servings: null,
                servings_to_eat: null,
                day: null,
              })),
              ...mealIds.map((_, i) => ({
                id: `entry-recipe-${i}`,
                meal_plan_id: PLAN_ID,
                sort_order: mealIds.length + i,
                quantity: 1,
                meal_id: null,
                recipe_id: RECIPE_ID,
                servings: 4,
                servings_to_eat: 4,
                day: null,
              })),
            ]),
          );
        }
        if (sql.includes('from meal_plans')) {
          return Promise.resolve(makeQueryResult([mealPlanRow]));
        }
        if (sql.includes('from meal_recipes')) {
          const requested = (params?.[0] as string[] | undefined) ?? [];
          return Promise.resolve(
            makeQueryResult(
              requested.flatMap(mealId => [
                {
                  meal_id: mealId,
                  recipe_id: RECIPE_ID,
                  sort_order: 0,
                  servings: 4,
                  servings_to_eat: 4,
                },
                {
                  meal_id: mealId,
                  recipe_id: RECIPE_ID,
                  sort_order: 1,
                  servings: 4,
                  servings_to_eat: 4,
                },
              ]),
            ),
          );
        }
        if (sql.includes('from meal_ingredients')) {
          return Promise.resolve(makeQueryResult([]));
        }
        if (sql.includes('from meals')) {
          const requested = (params?.[0] as string[] | undefined) ?? [];
          return Promise.resolve(
            makeQueryResult(requested.map(id => ({...mealRow, id}))),
          );
        }
        if (sql.includes('from recipes r')) {
          return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
        }
        if (sql.includes('share_grants')) {
          return Promise.resolve(emptyShareGrant);
        }
        if (sql.includes('goal_calories')) {
          return Promise.resolve(makeQueryResult([nutritionGoalsRow]));
        }
        return Promise.resolve(makeQueryResult([]));
      }) as typeof mockQuery);
      return mockQuery;
    };

    const oneMealMock = buildMock([MEAL_ID]);
    const oneMealPlan = await loadMealPlanDetail(PLAN_ID, USER_ID, oneMealMock);
    const manyIds = ['meal-1', 'meal-2', 'meal-3'];
    const manyMealsMock = buildMock(manyIds);
    const manyMealsPlan = await loadMealPlanDetail(
      PLAN_ID,
      USER_ID,
      manyMealsMock,
    );

    expect(oneMealPlan?.entries).toHaveLength(2);
    expect(manyMealsPlan?.entries).toHaveLength(6);
    // Same query count for 3 meal entries (x 2 members) + 3 recipe
    // entries as for 1 + 1.
    expect(manyMealsMock.mock.calls.length).toBe(oneMealMock.mock.calls.length);
    expect(manyMealsMock.mock.calls.length).toBeLessThanOrEqual(8);
    // No per-entry meal lookup (loadMealDetail's single-meal query) and
    // no per-entry recipe lookup ever appear on the detail path.
    for (const mock of [oneMealMock, manyMealsMock]) {
      for (const [sql] of mock.mock.calls) {
        expect(sql).not.toMatch(/from meals\s+where id = \$1/);
        expect(sql).not.toMatch(/from recipes r[\s\S]*where r\.id = \$1\s*$/);
      }
    }
    // Entry content is unchanged at both scales: each meal entry has 2
    // recipe members, each recipe entry is the fixture recipe.
    expect(manyMealsPlan?.entries[0]).toMatchObject({
      type: 'meal',
      memberCount: 2,
      recipeCount: 2,
    });
    expect(manyMealsPlan?.entries[3]).toMatchObject({
      type: 'recipe',
      title: 'Soup',
      accessLost: false,
    });
  });
});

