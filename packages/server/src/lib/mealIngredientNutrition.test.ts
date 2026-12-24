import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';

import {estimateMealIngredientNutrition} from './mealIngredientNutrition.js';
import type {StoredIngredientNutrition} from './nutrition/ingredientNutritionCache.js';

const storedRow = (
  overrides: Partial<StoredIngredientNutrition> = {},
): StoredIngredientNutrition => ({
  id: 'nutrition-1',
  normalizedName: 'rice',
  displayName: 'Rice',
  caloriesKcal: 130,
  proteinG: 2.7,
  carbsG: 28,
  fiberG: 0.4,
  fatG: 0.3,
  sodiumMg: 1,
  sugarG: 0.1,
  provenance: 'usda_fdc',
  sourceRef: '123',
  sourceDataset: 'foundation',
  sourceBrand: null,
  matchStatus: 'auto',
  matchedName: 'Rice',
  lastCheckedAt: '2026-12-10T00:00:00.000Z',
  ...overrides,
});

const resolveRice = async () => ({
  row: storedRow(),
  origin: 'cache' as const,
  sourceErrors: [],
});

describe('estimateMealIngredientNutrition (#362, #1051 calc)', () => {
  test('calculates per-serving macros from the cached per-100g row', async () => {
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', quantity: 2, unit: 'cups', servings: 2},
      createMockQuery(),
      {resolve: resolveRice},
    );

    // 2 cups = 480 g; 130 kcal/100g -> 624 kcal whole, 312 per serving.
    expect(result).toMatchObject({
      calories: 312,
      proteinG: 6.48,
      carbsG: 67.2,
      fatG: 0.72,
      preparedWeightG: 480,
      nutritionStatus: 'ready',
      nutritionId: 'nutrition-1',
      hasAiEstimate: false,
      hasOff: false,
    });
    expect(result.satietyScore).toBeGreaterThan(0);
    expect(result.nutritionDisclaimer).toContain('USDA FoodData Central');
  });

  test('propagates provenance flags from the resolved row', async () => {
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', quantity: 100, unit: 'g', servings: 1},
      createMockQuery(),
      {
        resolve: async () => ({
          row: storedRow({provenance: 'ai-estimate', sourceRef: null}),
          origin: 'ai-estimate' as const,
          sourceErrors: [],
        }),
      },
    );
    expect(result.hasAiEstimate).toBe(true);
    expect(result.nutritionDisclaimer).toContain('AI estimates');
  });

  test('counts a count line from DB-loaded reference weights (#1382)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) =>
      Promise.resolve(
        (sql as string).includes('count_item_reference_weights')
          ? makeQueryResult([
              {lookup_key: 'egg', kind: 'count', grams: 50},
            ] as never)
          : makeQueryResult([] as never),
      )) as never);
    const result = await estimateMealIngredientNutrition(
      {name: 'Egg', quantity: 1, unit: null, servings: 1},
      mockQuery as never,
      {resolve: resolveRice},
    );
    // 1 egg = 50 g at the rice row's 130 kcal/100 g -> 65 kcal.
    expect(result.nutritionStatus).toBe('ready');
    expect(result.calories).toBeCloseTo(65);
    expect(result.preparedWeightG).toBeCloseTo(50);
  });

  test('returns failed nutrition when the DB store has no weight for a count line (#1382)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([] as never));
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', quantity: 3, unit: 'cloves', servings: 1},
      mockQuery as never,
      {
        resolve: resolveRice,
        // #1385: failed is now the outcome only when the AI
        // fallback also cannot estimate the line.
        aiFallbackDeps: {
          estimatePortionsAi: async () => {
            throw new Error('ai unavailable');
          },
          estimateWeightAi: async () => {
            throw new Error('ai unavailable');
          },
        },
      },
    );
    expect(result.nutritionStatus).toBe('failed');
  });

  test('counts a count line via the AI-estimate fallback when every deterministic tier misses (#1385)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([] as never));
    const result = await estimateMealIngredientNutrition(
      {name: 'Garlic', quantity: 3, unit: 'cloves', servings: 1},
      mockQuery as never,
      {
        resolve: async () => ({
          row: storedRow({
            normalizedName: 'garlic',
            displayName: 'Garlic',
            caloriesKcal: 149,
            proteinG: 6.4,
            carbsG: 33,
            fatG: 0.5,
            portions: [],
          }),
          origin: 'cache' as const,
          sourceErrors: [],
        }),
        aiFallbackDeps: {
          estimatePortionsAi: async () => [{label: '1 clove', grams: 3}],
        },
      },
    );
    // 3 cloves x 3 g at 149 kcal/100 g = 13.41 kcal, flagged as estimated.
    expect(result.nutritionStatus).toBe('ready');
    expect(result.calories).toBeCloseTo(13.41);
    expect(result.preparedWeightG).toBe(9);
    expect(result.hasAiEstimate).toBe(true);
    expect(result.nutritionDisclaimer).toContain('AI estimates');
  });

  test('returns failed nutrition when quantity is omitted entirely', async () => {
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', servings: 1},
      createMockQuery(),
      {resolve: resolveRice},
    );
    expect(result.nutritionStatus).toBe('failed');
  });

  test('returns failed nutrition (no throw) when the quantity cannot be converted', async () => {
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', quantity: 3, unit: 'cloves', servings: 1},
      createMockQuery(),
      {
        resolve: resolveRice,
        aiFallbackDeps: {
          estimatePortionsAi: async () => {
            throw new Error('ai unavailable');
          },
          estimateWeightAi: async () => {
            throw new Error('ai unavailable');
          },
        },
      },
    );
    expect(result).toEqual({
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
      fiberG: null,
      sugarG: null,
      sodiumMg: null,
      preparedWeightG: null,
      satietyScore: null,
      nutritionStatus: 'failed',
      nutritionDisclaimer: null,
      nutritionId: null,
      hasAiEstimate: false,
      hasOff: false,
    });
  });

  test('returns failed nutrition (no throw) when resolution fails', async () => {
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', quantity: 100, unit: 'g', servings: 1},
      createMockQuery(),
      {
        resolve: async () => {
          throw new Error('lookup down');
        },
      },
    );
    expect(result.nutritionStatus).toBe('failed');
    expect(result.calories).toBeNull();
  });
});

describe('estimateMealIngredientNutrition non-positive servings (#1285 tranche 5)', () => {
  test('returns the failed nutrition shape without resolving when servings is zero', async () => {
    let resolveCalls = 0;
    const resolve = async () => {
      resolveCalls += 1;
      return resolveRice();
    };
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', quantity: 2, unit: 'cups', servings: 0},
      createMockQuery(),
      {resolve},
    );
    expect(result.nutritionStatus).toBe('failed');
    expect(result.calories).toBeNull();
    expect(resolveCalls).toBe(0);
  });
});

describe('estimateMealIngredientNutrition unknown sugar/sodium (#1285 tranche 6)', () => {
  test('keeps sugar/sodium/fiber null per serving when the row lacks them', async () => {
    const result = await estimateMealIngredientNutrition(
      {name: 'Rice', quantity: 100, unit: 'g', servings: 2},
      createMockQuery(),
      {
        resolve: async () => ({
          row: storedRow({sugarG: null, sodiumMg: null, fiberG: null}),
          origin: 'cache' as const,
          sourceErrors: [],
        }),
      },
    );
    expect(result.nutritionStatus).toBe('ready');
    expect(result.sugarG).toBeNull();
    expect(result.sodiumMg).toBeNull();
    expect(result.fiberG).toBeNull();
    expect(result.calories).toBe(65);
  });
});
