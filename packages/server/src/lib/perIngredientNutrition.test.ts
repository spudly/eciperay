import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';

import type {ReferenceWeights} from './nutrition/referenceWeights.js';
import {
  computePerIngredientNutrition,
  fetchPerIngredientNutrition,
} from './perIngredientNutrition.js';

// DB reference-weight store entries (migration 045 seed) these
// tests exercise; production loads them from the DB (#1382).
const W: ReferenceWeights = {
  count: {egg: 50},
  whole: {
    orange: {defaultGrams: 140, sizes: {small: 96, medium: 140, large: 184}},
  },
  part: {},
  serving: {},
  garnish: {zest: 2, icing: 5, sprinkles: 2, 'citrus slice': 7, garnish: 2},
};

describe('computePerIngredientNutrition (#1275)', () => {
  test('computes per-serving calories and net carbs from per-100g values', () => {
    // 1 large egg: count-unit gram weight 50g (#1276), USDA egg values.
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-egg',
          kind: 'ingredient',
          name: 'egg',
          quantity: 1,
          unit: null,
          caloriesKcal: 143,
          carbsG: 1.1,
          fiberG: 0,
        },
      ],
      1,
      W,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-egg', counted: true, calories: 72, netCarbsG: 0.6},
    ]);
  });

  test('counts whole-fruit lines from the backstop (#1354 blender cake)', () => {
    // 1 whole navel orange at the 140 g reference portion and
    // 0.5 orange at 70 g, USDA orange values per 100 g.
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-orange-whole',
          kind: 'ingredient',
          name: 'whole Navel orange',
          quantity: 1,
          unit: null,
          caloriesKcal: 47,
          carbsG: 12,
          fiberG: 2,
        },
        {
          id: 'i-orange-half',
          kind: 'ingredient',
          name: 'orange',
          quantity: 0.5,
          unit: null,
          caloriesKcal: 47,
          carbsG: 12,
          fiberG: 2,
        },
      ],
      1,
      W,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-orange-whole', counted: true, calories: 66, netCarbsG: 14},
      {ingredientId: 'i-orange-half', counted: true, calories: 33, netCarbsG: 7},
    ]);
  });

  test('divides by the recipe servings basis', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-flour',
          kind: 'ingredient',
          name: 'Flour',
          quantity: 200,
          unit: 'g',
          caloriesKcal: 364,
          carbsG: 76,
          fiberG: 3,
        },
      ],
      4,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-flour', counted: true, calories: 182, netCarbsG: 36.5},
    ]);
  });

  test('marks an unmatched ingredient not counted instead of 0', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-mystery',
          kind: 'ingredient',
          name: 'Mystery powder',
          quantity: 1,
          unit: 'tbsp',
          caloriesKcal: null,
          carbsG: null,
          fiberG: null,
        },
      ],
      2,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-mystery', counted: false, calories: null, netCarbsG: null},
    ]);
  });

  test('marks an ingredient with no gram conversion not counted', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-cloves',
          kind: 'ingredient',
          name: 'Garlic',
          quantity: 3,
          unit: 'cloves',
          caloriesKcal: 149,
          carbsG: 33,
          fiberG: 2,
        },
      ],
      2,
    );
    expect(rows[0]?.counted).toBe(false);
  });

  test('counts a line from the portions stored on its nutrition row, including AI-estimated portions (#1385)', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-garlic',
          kind: 'ingredient',
          name: 'Garlic',
          quantity: 3,
          unit: 'cloves',
          caloriesKcal: 149,
          carbsG: 33,
          fiberG: 2,
          portions: [{label: '1 clove', grams: 3}],
          portionsAreAiEstimate: true,
        },
      ],
      1,
    );
    // 3 cloves x 3 g = 9 g at 149 kcal per 100 g = 13 kcal per serving.
    expect(rows).toEqual([
      {ingredientId: 'i-garlic', counted: true, calories: 13, netCarbsG: 2.8},
    ]);
  });

  test('shows net carbs as unknown when fiber is unknown', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-oil',
          kind: 'ingredient',
          name: 'Olive oil',
          quantity: 1,
          unit: 'tbsp',
          caloriesKcal: 884,
          carbsG: 0,
          fiberG: null,
        },
      ],
      1,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-oil', counted: true, calories: 133, netCarbsG: null},
    ]);
  });

  test('omits heading and component rows', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-h',
          kind: 'heading',
          name: 'For the sauce',
          quantity: null,
          unit: null,
          caloriesKcal: null,
          carbsG: null,
          fiberG: null,
        },
        {
          id: 'i-r',
          kind: 'recipe',
          name: 'Ranch dressing',
          quantity: 1,
          unit: null,
          caloriesKcal: null,
          carbsG: null,
          fiberG: null,
        },
      ],
      2,
    );
    expect(rows).toEqual([]);
  });
});

describe('computePerIngredientNutrition edge cases (#1285)', () => {
  test('returns no rows when servings is not positive', () => {
    expect(
      computePerIngredientNutrition(
        [
          {
            id: 'i-egg',
            kind: 'ingredient',
            name: 'egg',
            quantity: 1,
            unit: null,
            caloriesKcal: 143,
            carbsG: 1.1,
            fiberG: 0,
          },
        ],
        0,
      ),
    ).toEqual([]);
  });

  test('marks an ingredient with a null quantity not counted', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-salt',
          kind: 'ingredient',
          name: 'Salt',
          quantity: null,
          unit: null,
          caloriesKcal: 0,
          carbsG: 0,
          fiberG: 0,
        },
      ],
      2,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-salt', counted: false, calories: null, netCarbsG: null},
    ]);
  });

  test('counts a quantity-less garnish line at its default (#1384)', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-zest',
          kind: 'ingredient',
          name: 'lemon zest',
          quantity: null,
          unit: null,
          notes: 'for decoration',
          caloriesKcal: 100,
          carbsG: 10,
          fiberG: 0,
        },
      ],
      1,
      W,
    );
    // 2 g at 100 kcal per 100 g = 2 kcal for the whole recipe.
    expect(rows).toEqual([
      {ingredientId: 'i-zest', counted: true, calories: 2, netCarbsG: 0.2},
    ]);
  });

  test('marks an ingredient with a non-numeric quantity not counted', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-herb',
          kind: 'ingredient',
          name: 'Herbs',
          quantity: 'a pinch',
          unit: null,
          caloriesKcal: 10,
          carbsG: 1,
          fiberG: 0,
        },
      ],
      1,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-herb', counted: false, calories: null, netCarbsG: null},
    ]);
  });
});

describe('fetchPerIngredientNutrition (#1285)', () => {
  test('maps node-pg lowercased aliases and string quantities', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) =>
      Promise.resolve(
        (sql as string).includes('count_item_reference_weights')
          ? makeQueryResult([
              {lookup_key: 'egg', kind: 'count', grams: 50},
            ] as never)
          : makeQueryResult([
              {
                id: 'i-egg',
                kind: 'ingredient',
                name: 'egg',
                quantity: '1',
                unit: null,
                calorieskcal: 143,
                carbsg: 1.1,
                fiberg: 0,
              },
            ] as never),
      )) as never);
    const rows = await fetchPerIngredientNutrition(
      'version-1',
      1,
      mockQuery as never,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-egg', counted: true, calories: 72, netCarbsG: 0.6},
    ]);
  });

  test('carries notes so a stored quantity-less garnish line counts (#1384)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) =>
      Promise.resolve(
        (sql as string).includes('count_item_reference_weights')
          ? makeQueryResult([
              {lookup_key: 'zest', kind: 'garnish', grams: 2},
            ] as never)
          : makeQueryResult([
              {
                id: 'i-zest',
                kind: 'ingredient',
                name: 'lemon zest',
                quantity: null,
                unit: null,
                notes: 'for decoration',
                caloriesKcal: 100,
                carbsG: 10,
                fiberG: 0,
              },
            ] as never),
      )) as never);
    const rows = await fetchPerIngredientNutrition(
      'version-1',
      1,
      mockQuery as never,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-zest', counted: true, calories: 2, netCarbsG: 0.2},
    ]);
  });

  test('keeps a count line uncounted when the DB store has no entry for it', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) =>
      Promise.resolve(
        (sql as string).includes('count_item_reference_weights')
          ? makeQueryResult([] as never)
          : makeQueryResult([
              {
                id: 'i-garlic',
                kind: 'ingredient',
                name: 'Garlic',
                quantity: 3,
                unit: 'cloves',
                caloriesKcal: 149,
                carbsG: 33,
                fiberG: 2,
              },
            ] as never),
      )) as never);
    const rows = await fetchPerIngredientNutrition(
      'version-1',
      1,
      mockQuery as never,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-garlic', counted: false, calories: null, netCarbsG: null},
    ]);
  });

  test('counts a line whose stored portions are a JSON string (node-pg jsonb) (#1385)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'i-garlic',
          kind: 'ingredient',
          name: 'Garlic',
          quantity: 3,
          unit: 'cloves',
          caloriesKcal: 149,
          carbsG: 33,
          fiberG: 2,
          portions: JSON.stringify([{label: '1 clove', grams: 3}]),
          portionsAiEstimate: true,
        },
      ] as never),
    );
    const rows = await fetchPerIngredientNutrition(
      'version-1',
      1,
      mockQuery as never,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-garlic', counted: true, calories: 13, netCarbsG: 2.8},
    ]);
  });

  test('ignores malformed stored portions instead of failing the read (#1385)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) =>
      Promise.resolve(
        (sql as string).includes('count_item_reference_weights')
          ? makeQueryResult([
              {lookup_key: 'egg', kind: 'count', grams: 50},
            ] as never)
          : makeQueryResult([
              {
                id: 'i-egg',
                kind: 'ingredient',
                name: 'egg',
                quantity: 1,
                unit: null,
                caloriesKcal: 143,
                carbsG: 1.1,
                fiberG: 0,
                portions: [{label: 7, grams: '3'}, null, 'clove'],
                portionsaiestimate: null,
              },
              {
                id: 'i-flour',
                kind: 'ingredient',
                name: 'Flour',
                quantity: 200,
                unit: 'g',
                caloriesKcal: 364,
                carbsG: 76,
                fiberG: 3,
                portions: 42,
              },
            ] as never),
      )) as never);
    const rows = await fetchPerIngredientNutrition(
      'version-1',
      1,
      mockQuery as never,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-egg', counted: true, calories: 72, netCarbsG: 0.6},
      {ingredientId: 'i-flour', counted: true, calories: 728, netCarbsG: 146},
    ]);
  });

  test('reads the lowercased portionsAiEstimate alias when the driver lowercases it (#1385)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'i-garlic',
          kind: 'ingredient',
          name: 'Garlic',
          quantity: 3,
          unit: 'cloves',
          calorieskcal: 149,
          carbsg: 33,
          fiberg: 2,
          portions: [{label: '1 clove', grams: 3}],
          portionsaiestimate: true,
        },
      ] as never),
    );
    const rows = await fetchPerIngredientNutrition(
      'version-1',
      1,
      mockQuery as never,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-garlic', counted: true, calories: 13, netCarbsG: 2.8},
    ]);
  });

  test('reads camelCase aliases when the driver preserves them', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'i-flour',
          kind: 'ingredient',
          name: 'Flour',
          quantity: 200,
          unit: 'g',
          caloriesKcal: 364,
          carbsG: 76,
          fiberG: 3,
        },
      ] as never),
    );
    const rows = await fetchPerIngredientNutrition(
      'version-1',
      4,
      mockQuery as never,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-flour', counted: true, calories: 182, netCarbsG: 36.5},
    ]);
  });
});
