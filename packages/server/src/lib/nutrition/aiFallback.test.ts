import {jest} from '@jest/globals';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';

import {applyAiEstimateFallback, hasCoreNutritionValues} from './aiFallback.js';
import type {StoredIngredientNutrition} from './ingredientNutritionCache.js';

const storedRow = (
  overrides: Partial<StoredIngredientNutrition> = {},
): StoredIngredientNutrition => ({
  id: 'nutrition-1',
  normalizedName: 'garlic',
  displayName: 'Garlic',
  caloriesKcal: 149,
  proteinG: 6.4,
  carbsG: 33,
  fiberG: 2.1,
  fatG: 0.5,
  sodiumMg: 17,
  sugarG: 1,
  provenance: 'usda_fdc',
  sourceRef: '123',
  sourceDataset: 'foundation',
  sourceBrand: null,
  matchStatus: 'auto',
  matchedName: 'Garlic',
  portions: [],
  portionsAreAiEstimate: false,
  lastCheckedAt: '2026-12-10T00:00:00.000Z',
  ...overrides,
});

const fullValues = {
  caloriesKcal: 100,
  proteinG: 10,
  carbsG: 5,
  fiberG: 1,
  fatG: 2,
  sodiumMg: 10,
  sugarG: 1,
};

describe('hasCoreNutritionValues', () => {
  test('requires calories, protein, carbs and fat only', () => {
    expect(hasCoreNutritionValues(storedRow())).toBe(true);
    expect(
      hasCoreNutritionValues(storedRow({fiberG: null, sugarG: null})),
    ).toBe(true);
    expect(hasCoreNutritionValues(storedRow({proteinG: null}))).toBe(false);
  });
});

describe('applyAiEstimateFallback (#1385)', () => {
  test('returns an already-resolved line untouched and calls no AI tier', async () => {
    const estimatePortionsAi = jest.fn(async () => []);
    const result = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Garlic', quantity: 100, unit: 'g'},
      createMockQuery(),
      {estimatePortionsAi},
    );
    expect(result).toMatchObject({grams: 100, applied: false});
    expect(estimatePortionsAi).not.toHaveBeenCalled();
  });

  test('leaves a quantity-less line unresolved (estimation impossible)', async () => {
    const estimatePortionsAi = jest.fn(async () => [
      {label: '1 clove', grams: 3},
    ]);
    const result = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Garlic', quantity: null, unit: null},
      createMockQuery(),
      {estimatePortionsAi},
    );
    expect(result).toMatchObject({grams: null, applied: false});
    expect(estimatePortionsAi).not.toHaveBeenCalled();
  });

  test('counts a count line from AI-estimated portions and persists them flagged', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const result = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Garlic', quantity: 3, unit: 'cloves'},
      mockQuery,
      {
        estimatePortionsAi: async () => [{label: '1 clove', grams: 3}],
      },
    );
    expect(result.grams).toBe(9);
    expect(result.usedAiPortion).toBe(true);
    expect(result.applied).toBe(true);
    expect(result.row.portions).toEqual([{label: '1 clove', grams: 3}]);
    expect(result.row.portionsAreAiEstimate).toBe(true);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('portions_ai_estimate'),
      ['nutrition-1', JSON.stringify([{label: '1 clove', grams: 3}]), true],
    );
  });

  test('falls back to a unit-specific weight estimate when generic portions do not match the unit', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const result = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Parsley', quantity: 2, unit: 'bunches'},
      mockQuery,
      {
        estimatePortionsAi: async () => [{label: '1 sprig', grams: 1}],
        estimateWeightAi: async () => 60,
      },
    );
    // 60 g for 2 bunches persists as 30 g per bunch and counts the line.
    expect(result.grams).toBe(60);
    expect(result.usedAiPortion).toBe(true);
    expect(result.row.portions).toContainEqual({label: '1 bunches', grams: 30});
  });

  test('uses the weight estimate when the portion estimate fails', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const result = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Garlic', quantity: 3, unit: 'cloves'},
      mockQuery,
      {
        estimatePortionsAi: async () => {
          throw new Error('ai down');
        },
        estimateWeightAi: async () => 9,
      },
    );
    expect(result.grams).toBe(9);
    expect(result.row.portions).toContainEqual({label: '1 cloves', grams: 3});
  });

  test('skips the generic portion tier when portions are already AI-estimated', async () => {
    const estimatePortionsAi = jest.fn(async () => [
      {label: '1 clove', grams: 3},
    ]);
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const result = await applyAiEstimateFallback(
      {
        row: storedRow({
          portions: [{label: '1 head', grams: 50}],
          portionsAreAiEstimate: true,
        }),
        name: 'Garlic',
        quantity: 3,
        unit: 'cloves',
      },
      mockQuery,
      {estimatePortionsAi, estimateWeightAi: async () => 9},
    );
    expect(estimatePortionsAi).not.toHaveBeenCalled();
    expect(result.grams).toBe(9);
  });

  test('stays unresolved when every AI tier fails or returns nothing usable', async () => {
    const failed = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Garlic', quantity: 3, unit: 'cloves'},
      createMockQuery(),
      {
        estimatePortionsAi: async () => [],
        estimateWeightAi: async () => {
          throw new Error('ai down');
        },
      },
    );
    expect(failed).toMatchObject({grams: null, applied: false});

    const zero = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Garlic', quantity: 3, unit: 'cloves'},
      createMockQuery(),
      {
        estimatePortionsAi: async () => [],
        estimateWeightAi: async () => 0,
      },
    );
    expect(zero).toMatchObject({grams: null, applied: false});
  });

  test('counts a unit-less line from a weight estimate labelled by ingredient name', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const row = storedRow({
      normalizedName: 'dragon fruit',
      displayName: 'Dragon fruit',
    });
    delete (row as {portions?: unknown}).portions;
    const result = await applyAiEstimateFallback(
      {
        row,
        name: 'Dragon fruit',
        quantity: 1,
        unit: null,
      },
      mockQuery,
      {
        estimatePortionsAi: async () => [],
        estimateWeightAi: async () => 330,
      },
    );
    expect(result.grams).toBe(330);
    expect(result.row.portions).toContainEqual({
      label: '1 Dragon fruit',
      grams: 330,
    });
  });

  test('fills missing core values from an AI estimate, persisted as ai-estimate provenance', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const result = await applyAiEstimateFallback(
      {
        row: storedRow({caloriesKcal: null, proteinG: null}),
        name: 'Garlic',
        quantity: 100,
        unit: 'g',
      },
      mockQuery,
      {estimateNutritionAi: async () => fullValues},
    );
    expect(result.grams).toBe(100);
    expect(result.applied).toBe(true);
    expect(result.row.caloriesKcal).toBe(100);
    expect(result.row.proteinG).toBe(10);
    // Present values are kept, not overwritten by the estimate.
    expect(result.row.carbsG).toBe(33);
    expect(result.row.provenance).toBe('ai-estimate');
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('calories_kcal'),
      ['nutrition-1', 100, 10, 33, 0.5, 'ai-estimate'],
    );
  });

  test('fills every core value when the matched row has none of them', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const result = await applyAiEstimateFallback(
      {
        row: storedRow({
          caloriesKcal: null,
          proteinG: null,
          carbsG: null,
          fatG: null,
        }),
        name: 'Garlic',
        quantity: 100,
        unit: 'g',
      },
      mockQuery,
      {estimateNutritionAi: async () => fullValues},
    );
    expect(result.row).toMatchObject({
      caloriesKcal: 100,
      proteinG: 10,
      carbsG: 5,
      fatG: 2,
      provenance: 'ai-estimate',
    });
    expect(result.applied).toBe(true);
  });

  test('stays unresolved when the nutrition estimate fails or cannot fill the core values', async () => {
    const failed = await applyAiEstimateFallback(
      {row: storedRow({caloriesKcal: null}), name: 'Garlic', quantity: 100, unit: 'g'},
      createMockQuery(),
      {
        estimateNutritionAi: async () => {
          throw new Error('ai down');
        },
      },
    );
    expect(failed.row.caloriesKcal).toBeNull();
    expect(failed.applied).toBe(false);

    const incomplete = await applyAiEstimateFallback(
      {row: storedRow({caloriesKcal: null}), name: 'Garlic', quantity: 100, unit: 'g'},
      createMockQuery(),
      {
        estimateNutritionAi: async () => ({...fullValues, caloriesKcal: null}),
      },
    );
    expect(incomplete.row.caloriesKcal).toBeNull();
    expect(incomplete.applied).toBe(false);
  });

  test('still counts the line when persistence of the estimate fails', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue(new Error('db down'));
    const result = await applyAiEstimateFallback(
      {row: storedRow(), name: 'Garlic', quantity: 3, unit: 'cloves'},
      mockQuery,
      {estimatePortionsAi: async () => [{label: '1 clove', grams: 3}]},
    );
    expect(result.grams).toBe(9);
    expect(result.applied).toBe(true);
  });

  test('still counts the line when persistence of filled core values fails', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue(new Error('db down'));
    const result = await applyAiEstimateFallback(
      {
        row: storedRow({caloriesKcal: null}),
        name: 'Garlic',
        quantity: 100,
        unit: 'g',
      },
      mockQuery,
      {estimateNutritionAi: async () => fullValues},
    );
    expect(result.grams).toBe(100);
    expect(result.row.caloriesKcal).toBe(100);
    expect(result.applied).toBe(true);
  });

  test('treats a row with no portions field as having no portions', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const row = storedRow();
    delete (row as {portions?: unknown}).portions;
    const result = await applyAiEstimateFallback(
      {row, name: 'Garlic', quantity: 3, unit: 'cloves'},
      mockQuery,
      {estimatePortionsAi: async () => [{label: '1 clove', grams: 3}]},
    );
    expect(result.grams).toBe(9);
    expect(result.row.portions).toEqual([{label: '1 clove', grams: 3}]);
  });

  test('replaces an existing portion with the same label instead of duplicating it', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const result = await applyAiEstimateFallback(
      {
        row: storedRow({portions: [{label: '1 clove', grams: 99}]}),
        name: 'Garlic',
        quantity: 3,
        unit: 'heads',
      },
      mockQuery,
      {
        estimatePortionsAi: async () => [{label: '1 clove', grams: 3}],
        estimateWeightAi: async () => 150,
      },
    );
    expect(result.row.portions).toEqual([
      {label: '1 clove', grams: 3},
      {label: '1 heads', grams: 50},
    ]);
    expect(result.grams).toBe(150);
  });
});
