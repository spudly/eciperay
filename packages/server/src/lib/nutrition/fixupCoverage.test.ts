import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';

import type {StoredIngredientNutrition} from './ingredientNutritionCache.js';
import {
  runFixupNutritionCoverage,
  scheduleFixupNutritionCoverage,
  summarizeFixupCoverage,
} from './fixupCoverage.js';
import type {ReferenceWeights} from './referenceWeights.js';

const versionRow = (overrides: Record<string, unknown> = {}) => ({
  version_id: 'version-1',
  recipe_id: 'recipe-1',
  servings: 1,
  title: 'Loaf',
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
  nutrition_disclaimer: null,
  nutrition_updated_at: null,
  nutrition_has_ai_estimate: false,
  nutrition_has_off: false,
  ...overrides,
});

const storedRow = (
  overrides: Partial<StoredIngredientNutrition> = {},
): StoredIngredientNutrition => ({
  id: 'nutrition-1',
  normalizedName: 'icing',
  displayName: 'Icing',
  caloriesKcal: 100,
  proteinG: 10,
  carbsG: 2,
  fiberG: 0,
  fatG: 1,
  sodiumMg: 10,
  sugarG: 1,
  provenance: 'usda_fdc',
  sourceRef: '123',
  sourceDataset: 'foundation',
  sourceBrand: null,
  matchStatus: 'auto',
  matchedName: 'Icing',
  lastCheckedAt: '2026-12-10T00:00:00.000Z',
  portions: [],
  portionsAreAiEstimate: false,
  ...overrides,
});

const WEIGHTS: ReferenceWeights = {
  count: {},
  whole: {},
  part: {},
  serving: {'protein powder scoop': 30},
  garnish: {icing: 5, garnish: 2},
};

const nutritionInfo = (
  overrides: Partial<import('@eciperay/types').NutritionInfo> = {},
): import('@eciperay/types').NutritionInfo => ({
  servings: 1,
  calories: 100,
  proteinG: 10,
  carbsG: 2,
  fatG: 1,
  fiberG: 0,
  sugarG: 1,
  sodiumMg: 10,
  preparedWeightG: 100,
  disclaimer: 'x',
  satietyScore: 70,
  status: 'ready',
  containsAiEstimate: false,
  containsOffValues: false,
  ...overrides,
});

describe('summarizeFixupCoverage (#1386)', () => {
  const ready = nutritionInfo({status: 'ready'});
  const partial = nutritionInfo({status: 'partial'});

  test('a ready recipe that recomputes partial is a surfaced coverage loss', () => {
    expect(summarizeFixupCoverage('v1', ready, partial)).toEqual({
      versionId: 'v1',
      status: 'partial',
      containsAiEstimate: false,
      coverageLoss: true,
    });
  });

  test('a ready recipe whose refresh fails is a surfaced coverage loss', () => {
    expect(summarizeFixupCoverage('v1', ready, null).coverageLoss).toBe(true);
  });

  test('staying ready, or never having been ready, is not a loss', () => {
    expect(summarizeFixupCoverage('v1', ready, ready).coverageLoss).toBe(
      false,
    );
    expect(summarizeFixupCoverage('v1', partial, partial).coverageLoss).toBe(
      false,
    );
    expect(summarizeFixupCoverage('v1', null, partial).coverageLoss).toBe(
      false,
    );
  });

  test('a pending recompute reads as failed, and a missing estimate flag reads as null', () => {
    const pending = nutritionInfo({status: 'pending'});
    delete pending.containsAiEstimate;
    const summary = summarizeFixupCoverage('v1', null, pending);
    expect(summary.status).toBe('failed');
    expect(summary.containsAiEstimate).toBeNull();
  });

  test('scheduling delegates to the shared refresh without throwing under test', () => {
    expect(() =>
      scheduleFixupNutritionCoverage('v1', createMockQuery() as never),
    ).not.toThrow();
    expect(() => scheduleFixupNutritionCoverage('v1')).not.toThrow();
  });
});

describe('runFixupNutritionCoverage (#1386)', () => {
  test('ingredient linking on a recipe with a quantity-less garnish and a scoop-unit protein powder leaves every ingredient counted', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'ing-1',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'white writing icing',
            quantity: null,
            unit: null,
            notes: 'for decoration',
          },
          {
            id: 'ing-2',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'protein powder',
            quantity: 1,
            unit: 'scoop',
            notes: null,
          },
        ]),
      )
      // link updates for both ingredients
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      // nutrition update
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 35,
            protein_g: 3.5,
            carbs_g: 0.7,
            fat_g: 0.4,
            fiber_g: 0,
            sugar_g: 0.4,
            sodium_mg: 4,
            prepared_weight_g: 35,
            satiety_score: 70,
            nutrition_status: 'ready',
            nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
          }),
        ]),
      );

    const summary = await runFixupNutritionCoverage('version-1', {
      queryFn: mockQuery as never,
      deps: {
        resolve: async () => ({
          row: storedRow(),
          origin: 'cache' as const,
          sourceErrors: [],
        }),
        referenceWeights: WEIGHTS,
      },
    });

    // Garnish counts at its 5 g default; the scoop counts at the
    // store's 30 g serving weight: 35 g prepared, nothing skipped.
    expect(summary).toEqual({
      versionId: 'version-1',
      status: 'ready',
      containsAiEstimate: false,
      coverageLoss: false,
    });
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('set calories'),
    );
    expect(updateCall?.[1]?.[8]).toBe(35);
    expect(updateCall?.[1]?.at(-1)).toBe('ready');
  });

  test('a fix-up whose renamed ingredient cannot be counted surfaces partial + coverage loss instead of a silent partial', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'ing-1',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'broth',
            quantity: 2,
            unit: 'cups',
            notes: null,
          },
          {
            id: 'ing-2',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'mystery renamed thing',
            quantity: null,
            unit: null,
            notes: null,
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 120,
            protein_g: 12,
            carbs_g: 4.8,
            fat_g: 2.4,
            fiber_g: 0,
            sugar_g: 2.4,
            sodium_mg: 960,
            prepared_weight_g: 480,
            satiety_score: 70,
            nutrition_status: 'partial',
            nutrition_disclaimer:
              'Partial totals: 1 ingredient could not be counted',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
          }),
        ]),
      );

    const summary = await runFixupNutritionCoverage('version-1', {
      previousNutrition: nutritionInfo({status: 'ready'}),
      queryFn: mockQuery as never,
      deps: {
        resolve: async () => ({
          row: storedRow(),
          origin: 'cache' as const,
          sourceErrors: [],
        }),
        referenceWeights: WEIGHTS,
        // The renamed, quantity-less line cannot even be estimated.
        aiFallbackDeps: {
          estimatePortionsAi: async () => {
            throw new Error('ai unavailable');
          },
          estimateWeightAi: async () => {
            throw new Error('ai unavailable');
          },
        },
      },
    });

    expect(summary.status).toBe('partial');
    expect(summary.coverageLoss).toBe(true);
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('set calories'),
    );
    expect(updateCall?.[1]?.at(-1)).toBe('partial');
    expect(updateCall?.[1]?.[10]).toContain(
      'Partial totals: 1 ingredient could not be counted',
    );
  });

  test('the same partial recompute with a previously partial state is not a loss', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'ing-1',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'broth',
            quantity: 2,
            unit: 'cups',
            notes: null,
          },
          {
            id: 'ing-2',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'mystery renamed thing',
            quantity: null,
            unit: null,
            notes: null,
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 120,
            protein_g: 12,
            carbs_g: 4.8,
            fat_g: 2.4,
            fiber_g: 0,
            sugar_g: 2.4,
            sodium_mg: 960,
            prepared_weight_g: 480,
            satiety_score: 70,
            nutrition_status: 'partial',
            nutrition_disclaimer:
              'Partial totals: 1 ingredient could not be counted',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
          }),
        ]),
      );
    const summary = await runFixupNutritionCoverage('version-1', {
      previousNutrition: nutritionInfo({status: 'partial'}),
      queryFn: mockQuery as never,
      deps: {
        resolve: async () => ({
          row: storedRow(),
          origin: 'cache' as const,
          sourceErrors: [],
        }),
        referenceWeights: WEIGHTS,
        aiFallbackDeps: {
          estimatePortionsAi: async () => {
            throw new Error('ai unavailable');
          },
          estimateWeightAi: async () => {
            throw new Error('ai unavailable');
          },
        },
      },
    });
    expect(summary.status).toBe('partial');
    expect(summary.coverageLoss).toBe(false);
  });

  test('a failing refresh is reported as failed, never thrown into the fix-up', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const summary = await runFixupNutritionCoverage('version-1', {
      queryFn: mockQuery as never,
    });
    expect(summary.status).toBe('failed');
    expect(summary.coverageLoss).toBe(false);
  });

  test('a throwing refresh is reported as failed (Error and non-Error), and is a loss when previously ready', async () => {
    const errorQuery = createMockQuery();
    errorQuery.mockRejectedValue(new Error('db down'));
    const fromError = await runFixupNutritionCoverage('version-1', {
      previousNutrition: nutritionInfo({status: 'ready'}),
      queryFn: errorQuery as never,
    });
    expect(fromError.status).toBe('failed');
    expect(fromError.coverageLoss).toBe(true);

    const stringQuery = createMockQuery();
    stringQuery.mockRejectedValue('db down');
    const fromString = await runFixupNutritionCoverage('version-1', {
      queryFn: stringQuery as never,
    });
    expect(fromString.status).toBe('failed');
    expect(fromString.coverageLoss).toBe(false);
  });

  test('a failed recompute that was already partial is not a coverage loss', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'ing-1',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'flour',
            quantity: null,
            unit: null,
            notes: null,
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 10,
            protein_g: 1,
            carbs_g: 1,
            fat_g: 0,
            fiber_g: 0,
            sugar_g: 0,
            sodium_mg: 1,
            prepared_weight_g: 10,
            satiety_score: 10,
            nutrition_status: 'partial',
            nutrition_disclaimer: 'Partial totals',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
          }),
        ]),
      );
    // The single quantity-less, non-garnish line cannot resolve or
    // be estimated, so the refresh itself fails — and a failure with
    // a previously partial state is not a coverage loss.
    const summary = await runFixupNutritionCoverage('version-1', {
      previousNutrition: nutritionInfo({status: 'partial'}),
      queryFn: mockQuery as never,
      deps: {
        resolve: async () => ({
          row: storedRow(),
          origin: 'cache' as const,
          sourceErrors: [],
        }),
        referenceWeights: WEIGHTS,
        aiFallbackDeps: {
          estimatePortionsAi: async () => {
            throw new Error('ai unavailable');
          },
          estimateWeightAi: async () => {
            throw new Error('ai unavailable');
          },
        },
      },
    });
    expect(summary.coverageLoss).toBe(false);
  });
});
