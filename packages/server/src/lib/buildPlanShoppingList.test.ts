import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {
  MEAL_ID,
  PLAN_ID,
  RECIPE_ID,
  USER_ID,
  accessibleRecipeRow,
  mealPlanRow,
  mealRow,
} from '../test/fixtures/mealQueryRows.js';
import {createMockQuery} from '../test/mockQuery.js';

import {buildPlanShoppingList} from './buildPlanShoppingList.js';

const emptyShareGrant = {...makeQueryResult([]), rowCount: 0};

const nutritionGoalsRowForShopping = {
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

describe('buildPlanShoppingList', () => {
  test('returns 404 when plan is missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    expect(result).toEqual({error: 'Meal plan not found', status: 404});
  });

  test('aggregates ingredients for recipe entries', async () => {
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
      if (sql.includes('from ingredients')) {
        return Promise.resolve(makeQueryResult([
          {name: 'Flour', quantity: 2, unit: 'cups', is_optional: false},
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.name).toBe('Flour');
  });

  test('skips heading lines when expanding a component recipe (#1285 tranche 9)', async () => {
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
      // The component-recipe load joins ingredients onto the recipe's
      // active version — it must be matched before the plain
      // accessible-recipe check below, which shares the 'from recipes r'
      // prefix.
      if (sql.includes('left join ingredients')) {
        return Promise.resolve(makeQueryResult([
          {
            recipe_id: 'component-1',
            title: 'Sauce',
            servings: 4,
            ingredient_id: 'comp-heading',
            sort_order: 0,
            kind: 'heading',
            name: 'For the sauce',
            quantity: null,
            unit: null,
            notes: null,
            is_optional: false,
            component_recipe_id: null,
          },
          {
            recipe_id: 'component-1',
            title: 'Sauce',
            servings: 4,
            ingredient_id: 'comp-garlic',
            sort_order: 1,
            kind: 'ingredient',
            name: 'Garlic',
            quantity: 3,
            unit: 'cloves',
            notes: null,
            is_optional: false,
            component_recipe_id: null,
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
        return Promise.resolve(
          makeQueryResult([nutritionGoalsRowForShopping]),
        );
      }
      if (sql.includes('from ingredients')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'row-ref',
            name: 'Sauce',
            quantity: 4,
            unit: null,
            is_optional: false,
            kind: 'recipe',
            component_recipe_id: 'component-1',
            sort_order: 0,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    // The component's real ingredient is bought; its heading buys
    // nothing and never appears as a shopping line.
    expect(result.lines).toEqual([
      expect.objectContaining({name: 'Garlic', quantity: 3}),
    ]);
  });

  test('component rows with null sort_order and kind fall back to defaults (#1285 tranche 8)', async () => {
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
      // The component-recipe load joins ingredients onto the recipe's
      // active version — it must be matched before the plain
      // accessible-recipe check below, which shares the 'from recipes r'
      // prefix.
      if (sql.includes('left join ingredients')) {
        return Promise.resolve(makeQueryResult([
          {
            recipe_id: 'component-1',
            title: 'Sauce',
            servings: 4,
            ingredient_id: 'comp-heading',
            sort_order: 0,
            kind: 'heading',
            name: 'For the sauce',
            quantity: null,
            unit: null,
            notes: null,
            is_optional: false,
            component_recipe_id: null,
          },
          {
            recipe_id: 'component-1',
            title: 'Sauce',
            servings: 4,
            ingredient_id: 'comp-garlic',
            sort_order: 1,
            kind: 'ingredient',
            name: 'Garlic',
            quantity: 3,
            unit: 'cloves',
            notes: null,
            is_optional: false,
            component_recipe_id: null,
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
        return Promise.resolve(
          makeQueryResult([nutritionGoalsRowForShopping]),
        );
      }
      if (sql.includes('from ingredients')) {
        return Promise.resolve(makeQueryResult([
          {
            id: 'row-ref',
            name: 'Sauce',
            quantity: 4,
            unit: null,
            is_optional: false,
            kind: 'recipe',
            component_recipe_id: 'component-1',
            sort_order: 0,
          },
          {
            id: 'row-plain',
            name: 'Salt',
            quantity: 1,
            unit: null,
            is_optional: false,
            kind: null,
            component_recipe_id: null,
            sort_order: null,
          },
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    // The component's real ingredient is bought; its heading buys
    // nothing and never appears as a shopping line.
    expect(result.lines).toEqual([
      expect.objectContaining({name: 'Garlic', quantity: 3}),
      expect.objectContaining({name: 'Salt', quantity: 1}),
    ]);
  });

  test('scales recipe entries by servings-to-cook, not servings-to-eat (#363)', async () => {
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

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    // Recipe serves 4 with 2 cups flour: cooking 8 servings doubles it
    // to 4 cups; the 2 servings eaten must not shrink the shopping list.
    expect(result.lines).toEqual([
      expect.objectContaining({name: 'Flour', quantity: 4}),
    ]);
  });

  test('leftover entries (cook 0) add nothing to the list (#540)', async () => {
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
          },
          {
            id: 'entry-2',
            meal_plan_id: PLAN_ID,
            sort_order: 1,
            quantity: 1,
            meal_id: null,
            recipe_id: RECIPE_ID,
            servings: 0,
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

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    // Only the cook entry counts: 2 cups at the recipe's 4 servings.
    expect(result.lines).toEqual([
      expect.objectContaining({name: 'Flour', quantity: 2}),
    ]);
    // The leftover entry must be skipped, not scaled to 0: a scaled
    // entry would still sum to 2 but would add a second source.
    expect(result.lines[0]?.sources).toHaveLength(1);
  });

  test('zero-cook direct ingredients add nothing to the list (#540)', async () => {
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
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([
          {
            name: 'Rice',
            quantity: 2,
            unit: 'cups',
            servings: 0,
            servings_to_eat: 2,
          },
        ]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([nutritionGoalsRowForShopping]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.lines).toEqual([]);
  });

  test('skips meal recipes with servings-to-cook 0 (leftover members, #540)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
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
              meal_id: MEAL_ID,
              recipe_id: null,
              servings: null,
            },
          ]),
        );
      }
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([nutritionGoalsRowForShopping]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve(emptyShareGrant);
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(
          makeQueryResult([{recipe_id: RECIPE_ID, servings: 0}]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.lines).toEqual([]);
    // The zero-cook member is skipped before its recipe is even loaded.
    expect(
      mockQuery.mock.calls.some(([sql]) => String(sql).includes('from ingredients')),
    ).toBe(false);
  });

  test('includes ingredients from meal entries', async () => {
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
            quantity: 2,
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meal_recipes where meal_id')) {
        return Promise.resolve(makeQueryResult([{recipe_id: RECIPE_ID, servings: 4}]));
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
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (
        sql.includes('from meal_recipes') &&
        sql.includes('where meal_id = $1')
      ) {
        return Promise.resolve(makeQueryResult([{recipe_id: RECIPE_ID, servings: 4}]));
      }
      if (sql.includes('from ingredients')) {
        return Promise.resolve(makeQueryResult([
          {name: 'Salt', quantity: 1, unit: 'tsp', is_optional: false},
        ]));
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.lines.some(line => line.name === 'Salt')).toBe(true);
  });

  test('skips lost-access recipe entries', async () => {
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
        return Promise.resolve(makeQueryResult([]));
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

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.lines).toEqual([]);
  });

  test('skips inaccessible recipes on meal entries', async () => {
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
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_recipes')) {
        return Promise.resolve(makeQueryResult([{recipe_id: RECIPE_ID, servings: 4}]));
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([]));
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

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.lines).toEqual([]);
  });

  test('skips recipe entries when access is lost after plan load', async () => {
    const mockQuery = createMockQuery();
    let recipeLoads = 0;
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
        recipeLoads += 1;
        if (recipeLoads === 1) {
          return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
        }
        return Promise.resolve(makeQueryResult([]));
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

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    expect(result.lines).toEqual([]);
  });

  test('includes a meal entry’s direct ingredients, scaled by plan quantity (#362)', async () => {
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
            quantity: 2,
            meal_id: MEAL_ID,
            recipe_id: null,
            servings: null,
          },
        ]));
      }
      if (sql.includes('from meals') && sql.includes('where id =')) {
        return Promise.resolve(makeQueryResult([mealRow]));
      }
      if (sql.includes('from meal_ingredients')) {
        return Promise.resolve(makeQueryResult([
          {name: 'Rice', quantity: 2, unit: 'cups'},
          {name: 'Protein shake', quantity: null, unit: null},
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

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    const rice = result.lines.find(line => line.name === 'Rice');
    // Entered quantity 2 cups, meal included twice in the plan → 4 cups,
    // with no recipe source (the ingredient belongs to the meal itself).
    expect(rice?.quantity).toBe(4);
    expect(rice?.unit).toBe('cups');
    expect(rice?.sources).toEqual([
      {
        mealId: MEAL_ID,
        mealTitle: mealRow.title,
        recipeId: null,
        recipeTitle: null,
      },
    ]);
    const shake = result.lines.find(line => line.name === 'Protein shake');
    expect(shake?.quantity).toBeNull();
  });
});
