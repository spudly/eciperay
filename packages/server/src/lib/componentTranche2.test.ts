import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {
  PLAN_ID,
  RECIPE_ID,
  USER_ID,
  accessibleRecipeRow,
  mealPlanRow,
} from '../test/fixtures/mealQueryRows.js';
import {createMockQuery} from '../test/mockQuery.js';

import {buildPlanShoppingList} from './buildPlanShoppingList.js';
import {
  loadComponentParents,
  loadComponentRecipeMap,
  markReferencingParentsNutritionPending,
} from './expandComponentIngredients.js';

const DRESSING_ID = 'dressing-1';

const dressingRows = [
  {
    recipe_id: DRESSING_ID,
    title: 'Yogurt Ranch Dressing',
    servings: 8,
    ingredient_id: 'd-ing-1',
    sort_order: 0,
    kind: 'ingredient',
    name: 'Buttermilk',
    quantity: 2,
    unit: 'cups',
    notes: null,
    is_optional: false,
    component_recipe_id: null,
  },
];

describe('loadComponentRecipeMap (#1063 tranche 2)', () => {
  test('loads a readable component with its active-version ingredients', async () => {
    const queryFn = (async (sql: string) => {
      if (sql.includes('left join ingredients i')) {
        return makeQueryResult(dressingRows);
      }
      return makeQueryResult([]);
    }) as never;
    const map = await loadComponentRecipeMap(
      [{componentRecipeId: DRESSING_ID}],
      USER_ID,
      queryFn,
    );
    const dressing = map.get(DRESSING_ID);
    expect(dressing?.servings).toBe(8);
    expect(dressing?.title).toBe('Yogurt Ranch Dressing');
    expect(dressing?.ingredients).toHaveLength(1);
    expect(dressing?.ingredients[0]?.name).toBe('Buttermilk');
  });

  test('an unreadable or deleted component is absent, never an error', async () => {
    const queryFn = (async () => makeQueryResult([])) as never;
    const map = await loadComponentRecipeMap(
      [{componentRecipeId: 'gone'}],
      USER_ID,
      queryFn,
    );
    expect(map.size).toBe(0);
  });
});

describe('loadComponentParents (#1063 tranche 2)', () => {
  test('returns the readable parents referencing the component', async () => {
    const queryFn = (async (sql: string, params: unknown[]) => {
      expect(sql).toContain("i.kind = 'recipe'");
      expect(params).toEqual([DRESSING_ID, USER_ID]);
      return makeQueryResult([
        {recipe_id: 'salad-1', title: 'Garden Salad with Yogurt Ranch'},
      ]);
    }) as never;
    await expect(
      loadComponentParents(DRESSING_ID, USER_ID, queryFn),
    ).resolves.toEqual([
      {recipeId: 'salad-1', title: 'Garden Salad with Yogurt Ranch'},
    ]);
  });
});

describe('markReferencingParentsNutritionPending (#1063 tranche 2)', () => {
  test('marks only active-version parents pending in one update', async () => {
    const calls: {sql: string; params: unknown[]}[] = [];
    const queryFn = (async (sql: string, params: unknown[]) => {
      calls.push({sql, params});
      return makeQueryResult([]);
    }) as never;
    await markReferencingParentsNutritionPending(DRESSING_ID, queryFn);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.sql).toContain("nutrition_status = 'pending'");
    expect(calls[0]?.sql).toContain('active_version_id');
    expect(calls[0]?.params).toEqual([DRESSING_ID]);
  });
});

describe('buildPlanShoppingList component expansion (#1063 tranche 2)', () => {
  test('expands component exactly once, with provenance (Mealie regression)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('left join ingredients i')) {
        return Promise.resolve(makeQueryResult(dressingRows));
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
              quantity: 2,
              meal_id: null,
              recipe_id: RECIPE_ID,
              servings: 4,
            },
          ]),
        );
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([accessibleRecipeRow]));
      }
      if (sql.includes('share_grants')) {
        return Promise.resolve({...makeQueryResult([]), rowCount: 0});
      }
      if (sql.includes('goal_calories')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('from ingredients')) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'ing-1',
              name: 'Flour',
              quantity: 2,
              unit: 'cups',
              is_optional: false,
              kind: 'ingredient',
              component_recipe_id: null,
              sort_order: 0,
            },
            {
              id: 'ing-2',
              name: 'Yogurt Ranch Dressing',
              quantity: 2,
              unit: null,
              is_optional: false,
              kind: 'recipe',
              component_recipe_id: DRESSING_ID,
              sort_order: 1,
            },
          ]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await buildPlanShoppingList(PLAN_ID, USER_ID, mockQuery);
    if ('error' in result) {
      throw new Error(result.error);
    }
    const buttermilk = result.lines.find(line => line.name === 'Buttermilk');
    // Reference: 2 of the dressing's 8 servings at parent scale 1 =
    // quarter batch; dressing's 2 cups buttermilk -> 0.5 cups, times
    // the plan entry's repeat count 2 = 1 cup. Never 2 (unscaled) and
    // never double-scaled by the aggregator.
    expect(buttermilk?.quantity).toBe(1);
    expect(buttermilk?.sources[0]?.componentTitle).toBe(
      'Yogurt Ranch Dressing',
    );
    const flour = result.lines.find(line => line.name === 'Flour');
    expect(flour?.quantity).toBe(4);
    expect(flour?.sources[0]?.componentTitle).toBeNull();
    // The reference row itself never appears as a purchasable line.
    expect(
      result.lines.some(line => line.name === 'Yogurt Ranch Dressing'),
    ).toBe(false);
  });
});
