import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {nockAnthropicMessage} from '../test/mockNockAnthropic.js';
import {
  MEAL_ID,
  RECIPE_ID,
  USER_ID,
  accessibleRecipeRow,
  mealRecipeRow,
  mealRow,
} from '../test/fixtures/mealQueryRows.js';
import {createMockQuery} from '../test/mockQuery.js';

import {
  buildMealCookPlan,
  resolveMealCookTimingStatus,
} from './buildMealCookPlan.js';

const emptyShareGrant = {...makeQueryResult([]), rowCount: 0};

describe('resolveMealCookTimingStatus', () => {
  test('returns ready, partial, and failed bands', () => {
    expect(resolveMealCookTimingStatus(0, 2, 2)).toBe('ready');
    expect(resolveMealCookTimingStatus(1, 1, 2)).toBe('partial');
    expect(resolveMealCookTimingStatus(2, 0, 2)).toBe('failed');
  });
});

type CookPlanFixture = {
  servingsToCook?: number;
  instructions: {
    id: string;
    step_number: number;
    body: string;
    estimated_duration_min: number | null;
    ingredient_references: string[];
  }[];
  ingredients: {
    id: string;
    name: string;
    quantity: number | null;
    unit: string | null;
    sort_order: number;
    kind: string;
  }[];
};

const cookPlanQuery = ({servingsToCook, instructions, ingredients}: CookPlanFixture) => {
  const mockQuery = createMockQuery();
  mockQuery.mockImplementation(((sql: string) => {
    if (sql.includes('from meals') && sql.includes('where id =')) {
      return Promise.resolve(makeQueryResult([mealRow]));
    }
    if (sql.includes('from meal_recipes')) {
      return Promise.resolve(makeQueryResult([
        {
          ...mealRecipeRow,
          ...(servingsToCook === undefined
            ? {}
            : {servings: servingsToCook, servings_to_eat: servingsToCook}),
        },
      ]));
    }
    if (sql.includes('from meal_ingredients')) {
      return Promise.resolve(makeQueryResult([]));
    }
    if (sql.includes('from recipes r')) {
      return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
    }
    if (sql.includes('share_grants')) {
      return Promise.resolve(emptyShareGrant);
    }
    if (sql.includes('from instructions')) {
      return Promise.resolve(makeQueryResult(instructions));
    }
    if (sql.includes('from ingredients')) {
      return Promise.resolve(makeQueryResult(ingredients));
    }
    return Promise.resolve(makeQueryResult([]));
  }) as typeof mockQuery);
  return mockQuery;
};

describe('buildMealCookPlan', () => {
  test('returns 404 when meal is missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({error: 'Meal not found', status: 404});
  });

  test('builds cook plan from ready recipes', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (
        sql.includes('from instructions') &&
        sql.includes('estimated_duration_min')
      ) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'instr-1',
            step_number: 1,
            body: 'Simmer',
            estimated_duration_min: 10,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.mealId).toBe(MEAL_ID);
    expect(result.plan.steps).toHaveLength(1);
    expect(result.plan.steps[0]?.recipeId).toBe(RECIPE_ID);
    expect(result.plan.timingStatus).toBe('ready');
  });

  test('composes scaled per-step ingredient panels at the member servings-to-cook (#963)', async () => {
    // Member cooks 8 servings of a 4-serving recipe: every panel line
    // scales ×2. Sugar is linked to no step, so it gathers on the first
    // step under the mise en place heading (the #643 recipe-mode rule).
    // Sugar's scaled line goes through the shared scaler's unit
    // conversion (scaleQuantity: 1 cup ×2 = 2 cups = 1 pint), exactly
    // as recipe cook mode renders the same ingredient at this scale.
    const mockQuery = cookPlanQuery({
      servingsToCook: 8,
      instructions: [
        {
          id: 'instr-1',
          step_number: 1,
          body: 'Mix dry ingredients',
          estimated_duration_min: 10,
          ingredient_references: ['ing-flour'],
        },
        {
          id: 'instr-2',
          step_number: 2,
          body: 'Season',
          estimated_duration_min: 5,
          ingredient_references: ['ing-salt'],
        },
      ],
      ingredients: [
        {id: 'ing-flour', name: 'Flour', quantity: 2, unit: 'cups', sort_order: 0, kind: 'ingredient'},
        {id: 'ing-salt', name: 'Salt', quantity: null, unit: null, sort_order: 1, kind: 'ingredient'},
        {id: 'ing-sugar', name: 'Sugar', quantity: 1, unit: 'cup', sort_order: 2, kind: 'ingredient'},
      ],
    });

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.steps[0]?.ingredients).toEqual({
      heading: 'Mise en place',
      lines: ['4 cups Flour', '1 pint Sugar'],
    });
    expect(result.plan.steps[1]?.ingredients).toEqual({
      heading: 'For this step',
      lines: ['Salt'],
    });
  });

  test('gives a linked step that uses no ingredients an explicit null panel (#963)', async () => {
    const mockQuery = cookPlanQuery({
      instructions: [
        {
          id: 'instr-1',
          step_number: 1,
          body: 'Mix dry ingredients',
          estimated_duration_min: 10,
          ingredient_references: ['ing-flour'],
        },
        {
          id: 'instr-2',
          step_number: 2,
          body: 'Preheat the oven',
          estimated_duration_min: 5,
          ingredient_references: [],
        },
      ],
      ingredients: [
        {id: 'ing-flour', name: 'Flour', quantity: 2, unit: 'cups', sort_order: 0, kind: 'ingredient'},
      ],
    });

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.steps[0]?.ingredients).toEqual({
      heading: 'For this step',
      lines: ['2 cups Flour'],
    });
    expect(result.plan.steps[1]).toHaveProperty('ingredients', null);
  });

  test('leaves steps panel-less when the recipe has no ingredient links at all (#963)', async () => {
    const mockQuery = cookPlanQuery({
      instructions: [
        {
          id: 'instr-1',
          step_number: 1,
          body: 'Mix dry ingredients',
          estimated_duration_min: 10,
          ingredient_references: [],
        },
      ],
      ingredients: [
        {id: 'ing-flour', name: 'Flour', quantity: 2, unit: 'cups', sort_order: 0, kind: 'ingredient'},
      ],
    });

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.steps[0]).not.toHaveProperty('ingredients');
  });

  test('defaults missing instruction durations to five minutes', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('estimated_duration_min')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'instr-1',
            step_number: 1,
            body: 'Simmer',
            estimated_duration_min: null,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.steps[0]?.durationMin).toBe(5);
  });

  test('returns 409 when member lost access', async () => {
    const mockQuery = createMockQuery();
    const privateRecipe = {...accessibleRecipeRow, user_id: 'other-user'};
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([privateRecipe]))
      .mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0})
      .mockResolvedValueOnce(makeQueryResult([privateRecipe]))
      .mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0});

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    });
  });

  test('returns 409 when recipe disappears while building', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0})
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0});

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    });
  });

  test('returns 409 when recipe disappears after the timing check', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([mealRow]))
      .mockResolvedValueOnce(makeQueryResult([mealRecipeRow]))
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0})
      .mockResolvedValueOnce(makeQueryResult([accessibleRecipeRow]))
      .mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0})
      .mockResolvedValueOnce(makeQueryResult([]));

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    });
  });

  test('returns 409 when the recipe disappears between the timing check and the reload', async () => {
    const mockQuery = createMockQuery();
    let recipeLoads = 0;
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from recipes r')) {
        recipeLoads += 1;
        // Loads: (1) meal detail member, (2) cook plan's first load —
        // both succeed; (3) the reload after the timing check finds the
        // recipe gone.
        return Promise.resolve(recipeLoads < 3
          ? makeQueryResult([accessibleRecipeRow])
          : makeQueryResult([]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    });
    expect(recipeLoads).toBe(3);
  });

  test('returns 502 when no steps can be built', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([
          {...accessibleRecipeRow, step_timing_status: 'failed'},
        ]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve({...makeQueryResult([]), rowCount: 0});
      }
      if (sql.includes('estimated_duration_min')) {
        return Promise.resolve(makeQueryResult([]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'Unable to build cook plan for this meal',
      status: 502,
    });
  });

  test('still includes steps when step timing refresh throws', async () => {
    nockAnthropicMessage('not-json');
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([
          {...accessibleRecipeRow, step_timing_status: null},
        ]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('from recipe_versions rv')) {
        return Promise.resolve(makeQueryResult([
          {
            version_id: accessibleRecipeRow.version_id,
            title: 'Soup',
            prep_time_min: null,
            cook_time_min: null,
            step_timing_status: null,
          },
        ]));
      }
      if (sql.includes('from instructions') && sql.includes('step_number')) {
        return Promise.resolve(makeQueryResult([{id: 'i1', step_number: 1, body: 'Chop'}]));
      }
      if (sql.includes('update recipe_versions')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('update instructions')) {
        return Promise.resolve(makeQueryResult([]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    // Timing generation failing must not drop the recipe from the plan
    // (#346): its steps are still cooked, with the default duration.
    expect(result.plan.steps).toHaveLength(1);
    expect(result.plan.steps[0]?.body).toBe('Chop');
    expect(result.plan.steps[0]?.durationMin).toBe(5);
    expect(result.plan.timingStatus).toBe('failed');
  });

  test('includes both recipes steps when the second recipe timing is not ready', async () => {
    const recipeB = '00000000-0000-4000-8000-000000000099';
    const versionB = '00000000-0000-4000-8000-000000000098';
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([
          mealRecipeRow,
          {...mealRecipeRow, recipe_id: recipeB, sort_order: 1},
        ]));
      }
      if (sql.includes('from recipes r')) {
        // Handles both the single-recipe lookup (params[0] is an id)
        // and loadMealDetail's batched lookup (#958: params[0] is the
        // array of member recipe ids).
        const requested = Array.isArray(params?.[0])
          ? (params[0] as string[])
          : [params?.[0] as string];
        return Promise.resolve(makeQueryResult(
          requested.map(recipeId =>
            recipeId === recipeB
              ? {
                  ...accessibleRecipeRow,
                  id: recipeB,
                  version_id: versionB,
                  title: 'Second Soup',
                  step_timing_status: 'failed',
                }
              : accessibleRecipeRow,
          ),
        ));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('estimated_duration_min')) {
        const versionId = params?.[0] as string;
        if (versionId === versionB) {
          return Promise.resolve(makeQueryResult([
            {
              id: 'instr-b1',
              step_number: 1,
              body: 'Bring vegetable stock to a boil.',
              estimated_duration_min: 10,
            },
            {
              id: 'instr-b2',
              step_number: 2,
              body: 'Add mushrooms and salt, simmer 15 minutes.',
              estimated_duration_min: 15,
            },
          ]));
        }
        return Promise.resolve(makeQueryResult([
          {
            id: 'instr-a1',
            step_number: 1,
            body: 'Heat olive oil in a pot.',
            estimated_duration_min: 10,
          },
          {
            id: 'instr-a2',
            step_number: 2,
            body: 'Add tomatoes and simmer.',
            estimated_duration_min: 10,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    // Regression for #346: the second recipe's steps were dropped entirely
    // because its step timing was not ready, leaving only the first
    // recipe's 2 steps ("Step 1 of 2").
    expect(result.plan.steps).toHaveLength(4);
    expect(
      result.plan.steps.filter(step => step.recipeId === RECIPE_ID),
    ).toHaveLength(2);
    expect(
      result.plan.steps.filter(step => step.recipeId === recipeB),
    ).toHaveLength(2);
    expect(result.plan.steps.map(step => step.body)).toEqual(
      expect.arrayContaining([
        'Bring vegetable stock to a boil.',
        'Add mushrooms and salt, simmer 15 minutes.',
      ]),
    );
    expect(result.plan.timingStatus).toBe('partial');
  });

  test('reports partial timing when one recipe stays not ready', async () => {
    const recipeB = '00000000-0000-4000-8000-000000000099';
    const mockQuery = createMockQuery();
    const recipeBLoads = new Map<string, number>();
    mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([
          mealRecipeRow,
          {...mealRecipeRow, recipe_id: recipeB, sort_order: 1},
        ]));
      }
      if (sql.includes('from recipes r')) {
        // Handles both the single-recipe lookup (params[0] is an id)
        // and loadMealDetail's batched lookup (#958: params[0] is the
        // array of member recipe ids — that query counts as a load of
        // each requested recipe).
        const requested = Array.isArray(params?.[0])
          ? (params[0] as string[])
          : [params?.[0] as string];
        return Promise.resolve(makeQueryResult(
          requested.map(recipeId => {
            const loads = (recipeBLoads.get(recipeId) ?? 0) + 1;
            recipeBLoads.set(recipeId, loads);
            if (recipeId === recipeB && loads > 1) {
              return {
                ...accessibleRecipeRow,
                id: recipeB,
                step_timing_status: 'failed',
              };
            }
            return recipeId === recipeB
              ? {...accessibleRecipeRow, id: recipeB}
              : accessibleRecipeRow;
          }),
        ));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('estimated_duration_min')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'instr-1',
            step_number: 1,
            body: 'Simmer',
            estimated_duration_min: 10,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.timingStatus).toBe('partial');
    // The not-ready recipe still contributes its steps to the plan (#346).
    expect(result.plan.steps).toHaveLength(2);
  });
});

describe('buildMealCookPlan uncovered paths (#1285 tranche 5)', () => {
  test('returns 409 when a meal recipe is no longer accessible', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      // No accessible recipe row and no share grant: the member's recipe
      // is gone for this user.
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    });
  });

  test('uses an unscaled panel when the refreshed recipe reports zero servings', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(
          makeQueryResult([{...accessibleRecipeRow, servings: 0}]),
        );
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('from instructions')) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'instr-1',
              step_number: 1,
              kind: 'step',
              body: 'Mix dry ingredients',
              estimated_duration_min: 10,
              ingredient_references: ['ing-flour'],
            },
          ]),
        );
      }
      if (sql.includes('from ingredients')) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'ing-flour',
              name: 'Flour',
              quantity: 2,
              unit: 'cups',
              sort_order: 0,
              kind: 'ingredient',
            },
          ]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    // Servings 0 would divide by zero: the panel stays at recipe scale.
    expect(result.plan.steps[0]?.ingredients).toEqual({
      heading: 'For this step',
      lines: ['2 cups Flour'],
    });
  });
});

describe('buildMealCookPlan inaccessible member (#1285 tranche 8)', () => {
  test('returns 409 when a meal member recipe is no longer accessible', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);
    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    });
  });
});

describe('buildMealCookPlan first member load (#1285 tranche 7)', () => {
  test('returns 409 when the member recipe is already gone at the cook plan first load', async () => {
    const mockQuery = createMockQuery();
    let recipeLoads = 0;
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([mealRecipeRow]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from recipes r')) {
        recipeLoads += 1;
        // Load (1) is the meal-detail member load and succeeds; load
        // (2) is buildMealCookPlan's own first load of the member and
        // finds the recipe already gone — the L199-204 guard.
        return Promise.resolve(
          recipeLoads < 2
            ? makeQueryResult([accessibleRecipeRow])
            : makeQueryResult([]),
        );
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    expect(result).toEqual({
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    });
    expect(recipeLoads).toBe(2);
  });
});

describe('buildMealCookPlan unreferenced-panel branches (#1285 tranche 9)', () => {
  test('tolerates an instruction whose ingredient_references is null', async () => {
    const mockQuery = cookPlanQuery({
      instructions: [
        {
          id: 'step-1',
          step_number: 1,
          body: 'Season the flour.',
          estimated_duration_min: 5,
          ingredient_references: ['ing-flour'],
        },
        {
          id: 'step-2',
          step_number: 2,
          body: 'Rest the dough.',
          estimated_duration_min: 10,
          ingredient_references: null as unknown as string[],
        },
      ],
      ingredients: [
        {
          id: 'ing-flour',
          name: 'flour',
          quantity: 2,
          unit: 'cups',
          sort_order: 0,
          kind: 'ingredient',
        },
        {
          id: 'ing-salt',
          name: 'salt',
          quantity: 1,
          unit: 'tsp',
          sort_order: 1,
          kind: 'ingredient',
        },
      ],
    });
    const result = await buildMealCookPlan(MEAL_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.plan.steps).toHaveLength(2);
    expect(result.plan.steps[1]).toHaveProperty('ingredients', null);
  });
});
