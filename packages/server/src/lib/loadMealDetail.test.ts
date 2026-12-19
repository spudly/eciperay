import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {
  MEAL_ID,
  RECIPE_ID,
  USER_ID,
  accessibleRecipeRow,
  mealIngredientRow,
  mealRecipeRow,
  mealRow,
} from '../test/fixtures/mealQueryRows.js';
import {emptyShareGrant} from '../test/mealQueryMock.js';
import {createMockQuery} from '../test/mockQuery.js';

import {
  loadMealDetail,
  listMealsForUser,
  nutritionFromMembers,
} from './loadMealDetail.js';

describe('loadMealDetail', () => {
  test('returns null when meal is missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    await expect(
      loadMealDetail(MEAL_ID, USER_ID, mockQuery),
    ).resolves.toBeNull();
  });

  test('loads meal with accessible recipe member', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce(emptyShareGrant);

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.title).toBe('Sunday Dinner');
    expect(meal?.members).toHaveLength(1);
    expect(meal?.members[0]?.title).toBe('Soup');
    expect(meal?.members[0]?.accessLost).toBe(false);
    expect(meal?.members[0]?.calories).toBe(100);
    expect(meal?.members[0]?.proteinG).toBe(10);
    expect(meal?.members[0]?.carbsG).toBe(5);
    expect(meal?.members[0]?.fatG).toBe(2);
  });

  test('parses pg numeric-string servings_to_eat, including "0" (#541)', async () => {
    // pg returns the numeric eat column as a string; a stored "0" is a
    // real value (eats none), not a missing one.
    for (const [stored, expected] of [
      ['0', 0],
      ['0.5', 0.5],
    ] as const) {
      const mockQuery = createMockQuery();
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([mealRow]))
        .mockResolvedValueOnce(
          makeQueryResult([{...mealRecipeRow, servings_to_eat: stored}]),
        )
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
        .mockResolvedValueOnce(emptyShareGrant);

      const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
      expect(meal?.members[0]?.servingsToEat).toBe(expected);
      // Recipe is 100 cal per serving: eat 0 contributes nothing and
      // eat 0.5 contributes half a serving.
      expect(meal?.nutrition?.calories).toBe(100 * expected);
    }
  });

  test('returns string timestamps when pg returns Date objects for the meal row', async () => {
    // Same timestamptz mismatch as the meal-plan row (#358/#360):
    // created_at / updated_at arrive as Date objects from node-postgres
    // but are declared (and consumed) as strings.
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            ...mealRow,
            created_at: new Date('2026-01-01T12:00:00.000Z'),
            updated_at: new Date('2026-01-02T12:00:00.000Z'),
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.createdAt).toBe('2026-01-01T12:00:00.000Z');
    expect(meal?.updatedAt).toBe('2026-01-02T12:00:00.000Z');
  });

  test('marks inaccessible recipes as accessLost', async () => {
    const mockQuery = createMockQuery();
    const privateRecipe = {...accessibleRecipeRow, user_id: 'other-user'};
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([privateRecipe]))
      .mockResolvedValueOnce(emptyShareGrant)
      .mockResolvedValueOnce(makeQueryResult([privateRecipe]))
      .mockResolvedValueOnce(emptyShareGrant);

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.members[0]?.accessLost).toBe(true);
    expect(meal?.members[0]?.title).toBe('Soup');
  });

  test('uses unavailable title when recipe row is missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(emptyShareGrant)
      .mockResolvedValueOnce(makeQueryResult([]));

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.members[0]?.title).toBe('Unavailable recipe');
    expect(meal?.members[0]?.accessLost).toBe(true);
  });

  test('nulls member macros when access is lost', async () => {
    const mockQuery = createMockQuery();
    const privateRecipe = {...accessibleRecipeRow, user_id: 'other-user'};
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(emptyShareGrant)
      .mockResolvedValueOnce(makeQueryResult([privateRecipe]))
      .mockResolvedValueOnce(emptyShareGrant);

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.members[0]?.calories).toBeNull();
    expect(meal?.members[0]?.proteinG).toBeNull();
    expect(meal?.members[0]?.carbsG).toBeNull();
    expect(meal?.members[0]?.fatG).toBeNull();
    expect(meal?.members[0]?.satietyScore).toBeNull();
  });

  test('leaves macro fields null when recipe nutrition is missing', async () => {
    const mockQuery = createMockQuery();
    const recipe = {
      ...accessibleRecipeRow,
      satiety_score: null,
      calories: null,
      protein_g: null,
      carbs_g: null,
      fat_g: null,
    };
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([recipe]))
      .mockResolvedValueOnce(emptyShareGrant);

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.members[0]?.satietyScore).toBeNull();
    expect(meal?.members[0]?.calories).toBeNull();
    expect(meal?.members[0]?.proteinG).toBeNull();
    expect(meal?.members[0]?.carbsG).toBeNull();
    expect(meal?.members[0]?.fatG).toBeNull();
  });

  test('leaves nutrition fields null when status is missing', async () => {
    const mockQuery = createMockQuery();
    const recipe = {...accessibleRecipeRow, nutrition_status: null};
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([recipe]))
      .mockResolvedValueOnce(emptyShareGrant);

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.members[0]?.nutritionStatus).toBeNull();
  });
});

describe('listMealsForUser', () => {
  test('returns meal summaries', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from meals')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const meals = await listMealsForUser(USER_ID, mockQuery);
    expect(meals).toHaveLength(1);
    expect(meals[0]?.title).toBe('Sunday Dinner');
    expect(meals[0]).not.toHaveProperty('members');
    expect(meals[0]).not.toHaveProperty('ingredients');
  });

  test('runs a constant number of queries regardless of meal and member count (#958)', async () => {
    // Regression for the serial N+1: the old implementation called
    // loadMealDetail once per meal, and each of those loaded its member
    // recipes one at a time. The list path must issue the same small
    // set of batched queries for 1 meal as for many.
    const buildMock = (mealIds: string[]) => {
      const mockQuery = createMockQuery();
      mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
        if (sql.includes('from meal_recipes')) {
          const requested = (params?.[0] as string[] | undefined) ?? [];
          return Promise.resolve(
            makeQueryResult(
              requested.flatMap(mealId => [
                {...mealRecipeRow, meal_id: mealId},
                {...mealRecipeRow, meal_id: mealId, sort_order: 1},
              ]),
            ),
          );
        }
        if (sql.includes('from meal_ingredients')) {
          const requested = (params?.[0] as string[] | undefined) ?? [];
          return Promise.resolve(
            makeQueryResult(
              requested.map(mealId => ({...mealIngredientRow, meal_id: mealId})),
            ),
          );
        }
        if (sql.includes('from meals')) {
          return Promise.resolve(
            makeQueryResult(mealIds.map(id => ({...mealRow, id}))),
          );
        }
        if (sql.includes('from recipes r')) {
          return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
        }
        if (sql.includes('share_grants')) {
          return Promise.resolve(emptyShareGrant);
        }
        return Promise.resolve(makeQueryResult([]));
      }) as typeof mockQuery);
      return mockQuery;
    };

    const oneMealMock = buildMock([MEAL_ID]);
    const oneMeal = await listMealsForUser(USER_ID, oneMealMock);
    const manyIds = ['meal-1', 'meal-2', 'meal-3', 'meal-4', 'meal-5'];
    const manyMealsMock = buildMock(manyIds);
    const manyMeals = await listMealsForUser(USER_ID, manyMealsMock);

    expect(manyMeals).toHaveLength(manyIds.length);
    // Same query count for 5 meals x 2 members as for 1 meal x 2 members.
    expect(manyMealsMock.mock.calls.length).toBe(oneMealMock.mock.calls.length);
    expect(manyMealsMock.mock.calls.length).toBeLessThanOrEqual(5);
    // No per-meal detail query and no per-member recipe lookup ever
    // appear on the list path.
    for (const mock of [oneMealMock, manyMealsMock]) {
      for (const [sql] of mock.mock.calls) {
        expect(sql).not.toMatch(/from meals\s+where id =/);
        expect(sql).not.toMatch(/from recipes r[\s\S]*where r\.id = \$1\s*$/);
      }
    }
    // Summaries stay identical in shape and content at both scales:
    // 2 members of a 100 cal/serving recipe eaten at 4 servings (800)
    // plus the direct ingredient's 400 = 1200.
    expect(oneMeal[0]?.memberCount).toBe(3);
    expect(manyMeals[0]?.memberCount).toBe(3);
    expect(manyMeals[0]?.nutrition?.calories).toBe(1200);
    expect(manyMeals[0]?.nutrition).toEqual(oneMeal[0]?.nutrition);
  });

  test('loadMealDetail runs a constant number of queries regardless of member count (#958)', async () => {
    const buildMock = (memberCount: number) => {
      const mockQuery = createMockQuery();
      mockQuery.mockImplementation(((sql: string) => {
        if (sql.includes('from meal_recipes')) {
          return Promise.resolve(
            makeQueryResult(
              Array.from({length: memberCount}, (_, i) => ({
                ...mealRecipeRow,
                sort_order: i,
              })),
            ),
          );
        }
        if (sql.includes('from meal_ingredients')) {
          return Promise.resolve(makeQueryResult([]));
        }
        if (sql.includes('from meals')) {
          return Promise.resolve(makeQueryResult([mealRow]));
        }
        if (sql.includes('from recipes r')) {
          return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
        }
        if (sql.includes('share_grants')) {
          return Promise.resolve(emptyShareGrant);
        }
        return Promise.resolve(makeQueryResult([]));
      }) as typeof mockQuery);
      return mockQuery;
    };

    const oneMemberMock = buildMock(1);
    const oneMember = await loadMealDetail(MEAL_ID, USER_ID, oneMemberMock);
    const manyMembersMock = buildMock(6);
    const manyMembers = await loadMealDetail(
      MEAL_ID,
      USER_ID,
      manyMembersMock,
    );

    expect(oneMember?.members).toHaveLength(1);
    expect(manyMembers?.members).toHaveLength(6);
    expect(manyMembersMock.mock.calls.length).toBe(
      oneMemberMock.mock.calls.length,
    );
    expect(manyMembersMock.mock.calls.length).toBeLessThanOrEqual(5);
  });
});

describe('loadMealDetail direct ingredients (#362)', () => {
  test('loads a direct-only meal with hand-computed nutrition totals', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([mealIngredientRow]));

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.members).toHaveLength(0);
    expect(meal?.ingredients).toHaveLength(1);
    expect(meal?.ingredients[0]).toMatchObject({
      name: 'Rice',
      quantity: 2,
      unit: 'cups',
      servingsToCook: 2,
      servingsToEat: 2,
      calories: 200,
    });
    expect(meal?.memberCount).toBe(1);
    // A direct-only meal has no recipe members (#498).
    expect(meal?.recipeCount).toBe(0);
    // Per-serving 200 cal × servings eaten 2 = 400; weight is the
    // whole-entry 300 g × (eat 2 / cook 2), so also unchanged. This is
    // the #363 backfill case: eat = cook reproduces the old numbers.
    expect(meal?.nutrition).toMatchObject({
      calories: 400,
      proteinG: 8,
      carbsG: 88,
      fatG: 2,
      fiberG: 2,
      sugarG: 0,
      sodiumMg: 10,
      preparedWeightG: 300,
      status: 'ready',
    });
  });

  test('loads a zero-cook direct ingredient with ready nutrition (#540)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {...mealIngredientRow, servings: 0, servings_to_eat: 2},
        ]),
      );

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.ingredients[0]).toMatchObject({
      servingsToCook: 0,
      servingsToEat: 2,
    });
    // Per-serving 200 cal × 2 eaten; weight is the whole entry.
    expect(meal?.nutrition).toMatchObject({
      calories: 400,
      proteinG: 8,
      preparedWeightG: 300,
      status: 'ready',
    });
  });

  test('maps a direct ingredient with no nutrition status to null', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([{...mealIngredientRow, nutrition_status: null}]),
      );

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.ingredients).toHaveLength(1);
    expect(meal?.ingredients[0]?.nutritionStatus).toBeNull();
  });

  test('sums recipes and direct ingredients in a mixed meal', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([mealIngredientRow]))
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce(emptyShareGrant);

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.members).toHaveLength(1);
    expect(meal?.ingredients).toHaveLength(1);
    expect(meal?.memberCount).toBe(2);
    // Only the recipe member counts toward the recipe count (#498):
    // a meal of 1 recipe + 1 direct ingredient reads "1 recipe".
    expect(meal?.recipeCount).toBe(1);
    // Recipe: 100 cal/serving × 4 servings = 400 cal, 40 protein,
    // 20 carbs, 8 fat, 400 g. Direct: 400 cal, 8 protein, 88 carbs,
    // 2 fat, 2 fiber, 10 sodium, 300 g (see fixture). The recipe member's
    // fiber is unknown, so the aggregate fiber stays unknown (#613).
    expect(meal?.nutrition).toMatchObject({
      calories: 800,
      proteinG: 48,
      carbsG: 108,
      fatG: 10,
      fiberG: null,
      sugarG: 0,
      sodiumMg: 10,
      preparedWeightG: 700,
      status: 'ready',
    });
  });

  test('marks totals partial when a direct ingredient has no ready nutrition', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            ...mealIngredientRow,
            calories: null,
            protein_g: null,
            carbs_g: null,
            fat_g: null,
            fiber_g: null,
            sugar_g: null,
            sodium_mg: null,
            prepared_weight_g: null,
            satiety_score: null,
            nutrition_status: 'failed',
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce(emptyShareGrant);

    const meal = await loadMealDetail(MEAL_ID, USER_ID, mockQuery);
    expect(meal?.nutrition?.status).toBe('partial');
    expect(meal?.nutrition?.calories).toBe(400);
  });
});

describe('nutritionFromMembers', () => {
  test('aggregates member nutrition', () => {
    const recipesById = new Map([[RECIPE_ID, accessibleRecipeRow]]);
    const nutrition = nutritionFromMembers(
      [
        {
          recipeId: RECIPE_ID,
          sortOrder: 0,
          servingsToCook: 4,
          servingsToEat: 4,
          title: 'Soup',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          satietyScore: 50,
          nutritionStatus: 'ready',
          calories: 100,
          proteinG: 10,
          carbsG: 5,
          fatG: 2,
        },
      ],
      recipesById,
    );
    expect(nutrition.calories).toBeGreaterThan(0);
  });

  test('falls back to eaten servings, then one, when nothing is cooked (#1285 tranche 6)', () => {
    const base = {
      name: 'Rice',
      quantity: 2,
      unit: 'cups',
      sortOrder: 0,
      satietyScore: 60,
      nutritionStatus: 'ready' as const,
      calories: 200,
      proteinG: 4,
      carbsG: 44,
      fatG: 1,
      fiberG: 1,
      sugarG: 0,
      sodiumMg: 5,
      preparedWeightG: 300,
    };
    // Cook 0 / eat 2: the eaten count is the portion's recipe servings.
    expect(
      nutritionFromMembers([], new Map(), [
        {...base, servingsToCook: 0, servingsToEat: 2},
      ]).calories,
    ).toBe(400);
    // Cook 0 / eat 0: the recipe-servings basis falls back to a single
    // serving, and with nothing eaten the contribution is zero.
    expect(
      nutritionFromMembers([], new Map(), [
        {...base, servingsToCook: 0, servingsToEat: 0},
      ]).calories,
    ).toBe(0);
  });

  test('scales direct ingredients by their own entry-level servings', () => {
    const nutrition = nutritionFromMembers([], new Map(), [
      {
        name: 'Rice',
        quantity: 2,
        unit: 'cups',
        sortOrder: 0,
        servingsToCook: 3,
        servingsToEat: 3,
        satietyScore: 60,
        nutritionStatus: 'ready',
        calories: 200,
        proteinG: 4,
        carbsG: 44,
        fatG: 1,
        fiberG: 1,
        sugarG: 0,
        sodiumMg: 5,
        preparedWeightG: 300,
      },
    ]);
    // 200 cal × 3 servings eaten; the 300 g stored weight covers the
    // 3 servings cooked, and eat = cook, so it is not scaled either.
    expect(nutrition).toMatchObject({
      calories: 600,
      proteinG: 12,
      preparedWeightG: 300,
      status: 'ready',
    });
  });

  test('scales members by servings-to-eat, not servings-to-cook (#363)', () => {
    const recipesById = new Map([[RECIPE_ID, accessibleRecipeRow]]);
    const nutrition = nutritionFromMembers(
      [
        {
          recipeId: RECIPE_ID,
          sortOrder: 0,
          servingsToCook: 8,
          servingsToEat: 2,
          title: 'Soup',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          satietyScore: 50,
          nutritionStatus: 'ready',
          calories: 100,
          proteinG: 10,
          carbsG: 5,
          fatG: 2,
        },
      ],
      recipesById,
    );
    // Per-serving 100 cal × 2 eaten = 200 (not × 8 cooked); the whole
    // recipe's 400 g scales by 2 eaten / 4 recipe servings = 200 g.
    expect(nutrition).toMatchObject({
      calories: 200,
      proteinG: 20,
      preparedWeightG: 200,
      status: 'ready',
    });
  });

  test('zero-cook direct ingredient keeps its nutrition on the eat basis (#540)', () => {
    const nutrition = nutritionFromMembers([], new Map(), [
      {
        name: 'Rice',
        quantity: 2,
        unit: 'cups',
        sortOrder: 0,
        servingsToCook: 0,
        servingsToEat: 2,
        satietyScore: 60,
        nutritionStatus: 'ready',
        calories: 200,
        proteinG: 4,
        carbsG: 44,
        fatG: 1,
        fiberG: 1,
        sugarG: 0,
        sodiumMg: 5,
        preparedWeightG: 300,
      },
    ]);
    // Stored per-serving macros were estimated at servings-to-eat
    // (saveMeal's zero-cook basis): 200 cal × 2 eaten = 400, and the
    // 300 g whole-entry weight scales eat / eat, so it is whole.
    expect(nutrition).toMatchObject({
      calories: 400,
      proteinG: 8,
      preparedWeightG: 300,
      status: 'ready',
    });
  });

  test('scales a direct ingredient proportionally eat/cook (#363)', () => {
    const nutrition = nutritionFromMembers([], new Map(), [
      {
        name: 'Rice',
        quantity: 2,
        unit: 'cups',
        sortOrder: 0,
        servingsToCook: 4,
        servingsToEat: 1,
        satietyScore: 60,
        nutritionStatus: 'ready',
        calories: 200,
        proteinG: 4,
        carbsG: 44,
        fatG: 1,
        fiberG: 1,
        sugarG: 0,
        sodiumMg: 5,
        preparedWeightG: 300,
      },
    ]);
    // Per-serving macros × 1 eaten; the 300 g whole-cooked-entry
    // weight scales by eat / cook = 1/4.
    expect(nutrition).toMatchObject({
      calories: 200,
      proteinG: 4,
      preparedWeightG: 75,
      status: 'ready',
    });
  });
});

describe('listMealsForUser memberless meals (#1285 tranche 8)', () => {
  test('a meal with ingredients but no member recipes still lists', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([mealIngredientRow]));
      }
      if (sql.includes('from meals')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);
    const meals = await listMealsForUser(USER_ID, mockQuery);
    expect(meals).toHaveLength(1);
    expect(meals[0]?.title).toBe('Sunday Dinner');
  });
});
