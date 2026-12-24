import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';
import {spyOnGlobal} from '../test/spyOnGlobal.js';

import type {StoredIngredientNutrition} from './nutrition/ingredientNutritionCache.js';
import type {ReferenceWeights} from './nutrition/referenceWeights.js';
import {
  refreshRecipeNutrition,
  scheduleNutritionRefresh,
} from './refreshRecipeNutrition.js';

const SEED_WEIGHTS: ReferenceWeights = {
  count: {egg: 50},
  whole: {},
  part: {},
  serving: {},
  garnish: {zest: 2, icing: 5, sprinkles: 2, 'citrus slice': 7, garnish: 2},
};

const versionRow = (overrides: Record<string, unknown> = {}) => ({
  version_id: 'version-1',
  recipe_id: 'recipe-1',
  servings: 2,
  title: 'Soup',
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
  nutrition_has_ai_estimate: true,
  nutrition_has_off: false,
  ...overrides,
});

const storedRow = (
  overrides: Partial<StoredIngredientNutrition> = {},
): StoredIngredientNutrition => ({
  id: 'nutrition-1',
  normalizedName: 'broth',
  displayName: 'Broth',
  caloriesKcal: 50,
  proteinG: 5,
  carbsG: 2,
  fiberG: 0,
  fatG: 1,
  sodiumMg: 400,
  sugarG: 1,
  provenance: 'usda_fdc',
  sourceRef: '123',
  sourceDataset: 'foundation',
  sourceBrand: null,
  matchStatus: 'auto',
  matchedName: 'Broth',
  lastCheckedAt: '2026-12-10T00:00:00.000Z',
  ...overrides,
});

const resolveBroth = async () => ({
  row: storedRow(),
  origin: 'cache' as const,
  sourceErrors: [],
});

describe('refreshRecipeNutrition', () => {
  test('sums per-ingredient cached values deterministically and persists flags', async () => {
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
            name: 'Broth',
            quantity: 2,
            unit: 'cups',
          },
          {
            id: 'ing-2',
            kind: 'heading',
            nutrition_id: null,
            name: 'Section',
            quantity: null,
            unit: null,
          },
        ]),
      )
      // link update for ing-1
      .mockResolvedValueOnce(makeQueryResult([]))
      // nutrition update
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
            nutrition_status: 'ready',
            nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            nutrition_has_ai_estimate: false,
          }),
        ]),
      );

    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: resolveBroth,
    });

    // 2 cups = 480 g; per-100g 50 kcal -> 240 kcal whole, 120 per serving.
    expect(result).toMatchObject({
      calories: 120,
      preparedWeightG: 480,
      status: 'ready',
      containsAiEstimate: false,
      containsOffValues: false,
    });
    expect(result?.satietyScore).toBeGreaterThan(0);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('nutrition_id'),
      ['ing-1', 'nutrition-1'],
    );
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('satiety_score'),
      expect.arrayContaining(['version-1', 120, 12]),
    );
  });

  test('stores label-rounded per-serving values, not raw floats (#1271)', async () => {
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
            name: 'Broth',
            quantity: 100,
            unit: 'g',
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 35,
            protein_g: 8.6,
            carbs_g: 0.1,
            fat_g: 0,
            fiber_g: 1.3,
            sugar_g: 2.4,
            sodium_mg: 67,
            prepared_weight_g: 100,
            satiety_score: 70,
            nutrition_status: 'ready',
            nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            nutrition_has_ai_estimate: false,
          }),
        ]),
      );

    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: async () => ({
        row: storedRow({
          caloriesKcal: 70.6,
          proteinG: 17.28,
          carbsG: 0.15,
          fatG: 0.00125,
          fiberG: 2.52,
          sugarG: 4.898,
          sodiumMg: 134.89375,
        }),
        origin: 'cache' as const,
        sourceErrors: [],
      }),
    });

    // 100 g at the per-100g values above, 2 servings: raw per-serving
    // floats (35.3 kcal, 0.000625 g fat, 67.446875 mg sodium) are
    // stored rounded — calories/sodium/weight whole, macros 1 decimal.
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('set calories'),
    );
    expect(updateCall?.[1]).toEqual(
      expect.arrayContaining(['version-1', 35, 8.6, 0.1, 0, 1.3, 2.4, 67, 100]),
    );
    expect(result).toMatchObject({calories: 35, fatG: 0, sodiumMg: 67});
  });

  test('computes nutrition when pg delivers quantity as a numeric string (#1235)', async () => {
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
            name: 'Broth',
            // `ingredients.quantity` is Postgres `numeric`; node-pg
            // returns it as a string. Before the fetchVersionIngredients
            // coercion, this failed unitToGrams' Number.isFinite guard,
            // the ingredient was skipped, and production marked every
            // recipe's nutrition failed.
            quantity: '100',
            unit: 'g',
          },
        ]),
      )
      // link update for ing-1
      .mockResolvedValueOnce(makeQueryResult([]))
      // nutrition update
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 25,
            protein_g: 2.5,
            carbs_g: 1,
            fat_g: 0.5,
            fiber_g: 0,
            sugar_g: 0.5,
            sodium_mg: 200,
            prepared_weight_g: 100,
            satiety_score: 70,
            nutrition_status: 'ready',
            nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            nutrition_has_ai_estimate: false,
          }),
        ]),
      );

    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: resolveBroth,
    });

    // 100 g at 50 kcal per 100 g -> 50 kcal whole, 25 per serving.
    expect(result).toMatchObject({
      calories: 25,
      preparedWeightG: 100,
      status: 'ready',
    });
    expect(mockQuery).not.toHaveBeenCalledWith(
      expect.stringContaining("nutrition_status = 'failed'"),
      expect.anything(),
    );
  });

  test('returns null when the post-update nutrition fetch is empty', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'ing-1',
            kind: 'ingredient',
            nutrition_id: 'nutrition-1',
            name: 'Broth',
            quantity: 100,
            unit: 'g',
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]));

    await expect(
      refreshRecipeNutrition('version-1', mockQuery, {resolve: resolveBroth}),
    ).resolves.toBeNull();
  });

  test('returns null when version is missing', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    await expect(
      refreshRecipeNutrition('missing', mockQuery),
    ).resolves.toBeNull();
  });

  test('marks nutrition failed and rethrows on error', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(new Error('ingredient query failed'));

    await expect(
      refreshRecipeNutrition('version-1', mockQuery, {resolve: resolveBroth}),
    ).rejects.toThrow('ingredient query failed');
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining("nutrition_status = 'failed'"),
      ['version-1'],
    );
  });

  test('marks nutrition failed when no ingredient can contribute', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'ing-1',
            kind: 'ingredient',
            nutrition_id: 'nutrition-1',
            name: 'Broth',
            quantity: 3,
            unit: 'cloves',
          },
        ]),
      )
      .mockResolvedValue(makeQueryResult([]));

    await expect(
      refreshRecipeNutrition('version-1', mockQuery, {
        resolve: resolveBroth,
        // #1385: with the AI fallback unavailable, a line no
        // deterministic tier can convert still cannot contribute.
        aiFallbackDeps: {
          estimatePortionsAi: async () => {
            throw new Error('ai unavailable');
          },
          estimateWeightAi: async () => {
            throw new Error('ai unavailable');
          },
        },
      }),
    ).rejects.toThrow('No ingredient nutrition could be calculated');
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining("nutrition_status = 'failed'"),
      ['version-1'],
    );
  });

  test('schedules background refresh outside Jest workers', async () => {
    const previousWorkerId = process.env['JEST_WORKER_ID'];
    delete process.env['JEST_WORKER_ID'];
    const runScheduledRefresh = async (rejection: unknown) => {
      const mockQuery = createMockQuery();
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([versionRow()]))
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockRejectedValueOnce(rejection)
        .mockResolvedValue(makeQueryResult([]));
      const queued: (() => void)[] = [];
      const setImmediateSpy = spyOnGlobal('setImmediate');
      setImmediateSpy.mockImplementation(((
        fn: () => void,
      ) => {
        queued.push(fn);
        return 0 as unknown as NodeJS.Immediate;
      }) as typeof setImmediate);
      try {
        scheduleNutritionRefresh('version-1', mockQuery);
        expect(queued).toHaveLength(1);
        queued[0]?.();
        await new Promise(resolve => {
          setTimeout(resolve, 0);
        });
        expect(mockQuery).toHaveBeenCalledWith(
          expect.stringContaining("nutrition_status = 'failed'"),
          ['version-1'],
        );
      } finally {
        setImmediateSpy.mockRestore();
      }
    };

    try {
      await runScheduledRefresh(new Error('background fail'));
      await runScheduledRefresh({reason: 'non-error'});
    } finally {
      if (previousWorkerId === undefined) {
        delete process.env['JEST_WORKER_ID'];
      } else {
        process.env['JEST_WORKER_ID'] = previousWorkerId;
      }
    }
  });

  test('no-ops when running inside a Jest worker', () => {
    const mockQuery = createMockQuery();
    scheduleNutritionRefresh('version-1', mockQuery);
    expect(mockQuery).not.toHaveBeenCalled();
  });
});

describe('refreshRecipeNutrition component expansion (#1063 tranche 2)', () => {
  test('counts the component ingredients, scaled once, never the component name', async () => {
    const mockQuery = createMockQuery();
    const resolvedNames: string[] = [];
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('left join ingredients i')) {
        return Promise.resolve(
          makeQueryResult([
            {
              recipe_id: 'dressing-1',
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
          ]),
        );
      }
      if (sql.includes('from recipe_versions rv')) {
        return Promise.resolve(
          makeQueryResult([
            versionRow({
              servings: 4,
              calories: 15,
              protein_g: 1.25,
              carbs_g: 0.5,
              fat_g: 0.25,
              fiber_g: 0,
              sugar_g: 0.25,
              sodium_mg: 100,
              prepared_weight_g: 120,
              satiety_score: 50,
              nutrition_status: 'ready',
              nutrition_disclaimer: 'x',
              nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            }),
          ]),
        );
      }
      if (sql.includes('select user_id from recipes')) {
        return Promise.resolve(makeQueryResult([{user_id: 'user-1'}]));
      }
      if (sql.includes('component_recipe_id')) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'row-1',
              kind: 'recipe',
              nutrition_id: null,
              name: 'Yogurt Ranch Dressing',
              quantity: 2,
              unit: null,
              component_recipe_id: 'dressing-1',
              sort_order: 0,
            },
          ]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const result = await refreshRecipeNutrition(
      'version-1',
      mockQuery,
      {
        resolve: async (name: string) => {
          resolvedNames.push(name);
          return {
            row: storedRow({normalizedName: 'buttermilk'}),
            origin: 'cache' as const,
            sourceErrors: [],
          };
        },
      },
    );
    expect(result).not.toBeNull();
    // The component's own name is never resolved as a food; its
    // ingredient is, at the expanded quantity.
    expect(resolvedNames).toEqual(['Buttermilk']);
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('set calories'),
    );
    expect(updateCall).toBeDefined();
    // Buttermilk: 2 cups x (2 ref servings / 8 component servings) =
    // 0.5 cups = 120 g; stored row is 50 kcal / 100 g -> 60 kcal for
    // the whole recipe, 15 kcal per serving (4 servings).
    expect(updateCall?.[1]?.[1]).toBeCloseTo(15);
  });
});

describe('refreshRecipeNutrition partial totals (#1276)', () => {
  test('persists partial (not ready) when an ingredient is skipped', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'ing-1', kind: 'ingredient', nutrition_id: null, name: 'Broth', quantity: 100, unit: 'g'},
          {id: 'ing-2', kind: 'ingredient', nutrition_id: null, name: 'Garlic', quantity: 3, unit: 'cloves'},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 25, protein_g: 2.5, carbs_g: 1, fat_g: 0.5, fiber_g: 0,
            sugar_g: 0.5, sodium_mg: 200, prepared_weight_g: 100,
            satiety_score: 70, nutrition_status: 'partial',
            nutrition_disclaimer: 'Partial totals: 1 ingredient could not be counted',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: resolveBroth,
      referenceWeights: SEED_WEIGHTS,
      // #1385: partial is now the outcome only when the AI fallback
      // also cannot estimate the skipped line.
      aiFallbackDeps: {
        estimatePortionsAi: async () => {
          throw new Error('ai unavailable');
        },
        estimateWeightAi: async () => {
          throw new Error('ai unavailable');
        },
      },
    });
    expect(result?.status).toBe('partial');
    const updateCall = mockQuery.mock.calls.find(([sql]) => (sql as string).includes('set calories'));
    expect(updateCall?.[1]?.at(-1)).toBe('partial');
    expect(updateCall?.[1]?.[10]).toContain('Partial totals: 1 ingredient could not be counted');
  });

  test('counts quantity-less garnish lines at their defaults on recompute (#1384 blueberry loaf)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow({servings: 1})]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'ing-1', kind: 'ingredient', nutrition_id: null, name: 'white writing icing', quantity: null, unit: null, notes: 'for decoration'},
          {id: 'ing-2', kind: 'ingredient', nutrition_id: null, name: 'lemon zest', quantity: null, unit: null, notes: 'for decoration'},
          {id: 'ing-3', kind: 'ingredient', nutrition_id: null, name: 'flour', quantity: null, unit: null, notes: null},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      // The first garnish line triggers the lazy DB store load
      // (#1384): the garnish defaults arrive as store rows, never
      // code constants (migration 047 seed).
      .mockResolvedValueOnce(
        makeQueryResult([
          {lookup_key: 'icing', kind: 'garnish', grams: 5},
          {lookup_key: 'zest', kind: 'garnish', grams: 2},
          {lookup_key: 'garnish', kind: 'garnish', grams: 2},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            servings: 1, calories: 4, protein_g: 0.4, carbs_g: 0.1, fat_g: 0.1,
            fiber_g: 0, sugar_g: 0.1, sodium_mg: 28, prepared_weight_g: 7,
            satiety_score: 70, nutrition_status: 'partial', nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z', nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const result = await refreshRecipeNutrition('version-1', mockQuery, {resolve: resolveBroth});
    // Only the substantive flour line is skipped; both garnishes count.
    expect(result?.status).toBe('partial');
    const updateCall = mockQuery.mock.calls.find(([sql]) => (sql as string).includes('set calories'));
    // Icing 5 g + zest 2 g = 7 g prepared weight.
    expect(updateCall?.[1]?.[8]).toBe(7);
    expect(updateCall?.[1]?.[10]).toContain('Partial totals: 1 ingredient could not be counted');
  });

  test('counts a count-unit egg so it cannot silently drop out (#1276 Sola case)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow({servings: 1})]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'ing-1', kind: 'ingredient', nutrition_id: null, name: 'Egg', quantity: 1, unit: null},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            servings: 1, calories: 71.5, protein_g: 6.3, carbs_g: 0.55, fat_g: 4.75,
            fiber_g: 0, sugar_g: 0.55, sodium_mg: 35, prepared_weight_g: 50,
            satiety_score: 70, nutrition_status: 'ready', nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z', nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const eggRow = storedRow({caloriesKcal: 143, proteinG: 12.6, carbsG: 1.1, fatG: 9.5, sodiumMg: 70, sugarG: 1.1});
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: async () => ({row: eggRow, origin: 'cache' as const, sourceErrors: []}),
      referenceWeights: SEED_WEIGHTS,
    });
    expect(result?.status).toBe('ready');
    const updateCall = mockQuery.mock.calls.find(([sql]) => (sql as string).includes('set calories'));
    // 1 egg = 50 g at 143 kcal / 12.6 g protein per 100 g = 71.5 kcal,
    // stored label-rounded to a whole number per #1271.
    expect(updateCall?.[1]?.[1]).toBe(72);
    expect(updateCall?.[1]?.[2]).toBeCloseTo(6.3);
    expect(updateCall?.[1]?.at(-1)).toBe('ready');
  });
});

describe('refreshRecipeNutrition AI-estimate fallback (#1385)', () => {
  const garlicRow = storedRow({
    normalizedName: 'garlic',
    displayName: 'Garlic',
    caloriesKcal: 149,
    proteinG: 6.4,
    carbsG: 33,
    fatG: 0.5,
    sodiumMg: 17,
    sugarG: 1,
    portions: [],
  });
  const resolveByName = async (name: string) => ({
    row: name === 'Garlic' ? garlicRow : storedRow(),
    origin: 'cache' as const,
    sourceErrors: [],
  });
  const twoIngredientMocks = () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'ing-1', kind: 'ingredient', nutrition_id: null, name: 'Broth', quantity: 100, unit: 'g'},
          {id: 'ing-2', kind: 'ingredient', nutrition_id: null, name: 'Garlic', quantity: 3, unit: 'cloves'},
        ]),
      );
    return mockQuery;
  };

  test('counts a line every deterministic tier missed via a persisted AI portion estimate, reaching ready', async () => {
    const mockQuery = twoIngredientMocks();
    mockQuery
      // link broth, link garlic
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      // fallback persists the AI portions on the garlic cache row
      .mockResolvedValueOnce(makeQueryResult([]))
      // nutrition update
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 32, protein_g: 2.8, carbs_g: 2.5, fat_g: 0.6, fiber_g: 0.1,
            sugar_g: 0.6, sodium_mg: 201, prepared_weight_g: 109,
            satiety_score: 70, nutrition_status: 'ready', nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z', nutrition_has_ai_estimate: true,
          }),
        ]),
      );
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: resolveByName,
      referenceWeights: SEED_WEIGHTS,
      aiFallbackDeps: {
        estimatePortionsAi: async () => [{label: '1 clove', grams: 3}],
      },
    });
    expect(result?.status).toBe('ready');
    expect(result?.containsAiEstimate).toBe(true);
    const updateCall = mockQuery.mock.calls.find(([sql]) => (sql as string).includes('set calories'));
    // Broth 100 g (50 kcal) + garlic 3 cloves x 3 g at 149 kcal/100 g
    // (13.41 kcal) = 63.41 kcal whole, 32 per serving (2 servings).
    expect(updateCall?.[1]?.[1]).toBe(32);
    expect(updateCall?.[1]?.[8]).toBe(109);
    expect(updateCall?.[1]?.[10]).toContain('AI estimates');
    expect(updateCall?.[1]?.[10]).not.toContain('Partial totals');
    expect(updateCall?.[1]?.[11]).toBe(true);
    expect(updateCall?.[1]?.at(-1)).toBe('ready');
    // The estimate was persisted on the cache row, flagged as AI.
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('portions_ai_estimate'),
      ['nutrition-1', JSON.stringify([{label: '1 clove', grams: 3}]), true],
    );
  });

  test('stays partial when the AI fallback cannot estimate the missed line', async () => {
    const mockQuery = twoIngredientMocks();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 25, protein_g: 2.5, carbs_g: 1, fat_g: 0.5, fiber_g: 0,
            sugar_g: 0.5, sodium_mg: 200, prepared_weight_g: 100,
            satiety_score: 70, nutrition_status: 'partial',
            nutrition_disclaimer: 'Partial totals: 1 ingredient could not be counted',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z', nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: resolveByName,
      referenceWeights: SEED_WEIGHTS,
      aiFallbackDeps: {
        estimatePortionsAi: async () => {
          throw new Error('ai down');
        },
        estimateWeightAi: async () => {
          throw new Error('ai down');
        },
      },
    });
    expect(result?.status).toBe('partial');
    const updateCall = mockQuery.mock.calls.find(([sql]) => (sql as string).includes('set calories'));
    expect(updateCall?.[1]?.[10]).toContain('Partial totals: 1 ingredient could not be counted');
  });

  test('does not estimate a quantity-less non-garnish line (estimation impossible)', async () => {
    let portionCalls = 0;
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow({servings: 1})]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'ing-1', kind: 'ingredient', nutrition_id: null, name: 'Broth', quantity: 100, unit: 'g'},
          {id: 'ing-2', kind: 'ingredient', nutrition_id: null, name: 'Flour', quantity: null, unit: null, notes: null},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            servings: 1, calories: 50, protein_g: 5, carbs_g: 2, fat_g: 1, fiber_g: 0,
            sugar_g: 1, sodium_mg: 400, prepared_weight_g: 100,
            satiety_score: 70, nutrition_status: 'partial', nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z', nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: resolveByName,
      referenceWeights: SEED_WEIGHTS,
      aiFallbackDeps: {
        estimatePortionsAi: async () => {
          portionCalls += 1;
          return [{label: '1 cup', grams: 120}];
        },
      },
    });
    expect(result?.status).toBe('partial');
    expect(portionCalls).toBe(0);
  });
});

describe('refreshRecipeNutrition DB reference weights (#1382)', () => {
  test('counts an egg from weights loaded from the DB store', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow({servings: 1})]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'ing-1', kind: 'ingredient', nutrition_id: null, name: 'Egg', quantity: 1, unit: null},
        ]),
      )
      // link update
      .mockResolvedValueOnce(makeQueryResult([]))
      // reference-weight store load
      .mockResolvedValueOnce(
        makeQueryResult([{lookup_key: 'egg', kind: 'count', grams: 50}]),
      )
      // nutrition update
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            servings: 1, calories: 72, protein_g: 6.3, carbs_g: 0.55, fat_g: 4.75,
            fiber_g: 0, sugar_g: 0.55, sodium_mg: 35, prepared_weight_g: 50,
            satiety_score: 70, nutrition_status: 'ready', nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z', nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const eggRow = storedRow({caloriesKcal: 143, proteinG: 12.6, carbsG: 1.1, fatG: 9.5, sodiumMg: 70, sugarG: 1.1});
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: async () => ({row: eggRow, origin: 'cache' as const, sourceErrors: []}),
    });
    expect(result?.status).toBe('ready');
    const updateCall = mockQuery.mock.calls.find(([sql]) => (sql as string).includes('set calories'));
    expect(updateCall?.[1]?.[1]).toBe(72);
  });
});

describe('refreshRecipeNutrition portion resolution (#1279)', () => {
  test('counts 2 slices of Sola bread from the matched entry slice portion', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([versionRow({servings: 1})]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {id: 'ing-1', kind: 'ingredient', nutrition_id: null, name: 'Sola bread', quantity: 2, unit: 'slices'},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            servings: 1, calories: 140, protein_g: 6.72, carbs_g: 11.2, fat_g: 5.6,
            fiber_g: 0, sugar_g: 0.56, sodium_mg: 112, prepared_weight_g: 56,
            satiety_score: 70, nutrition_status: 'ready', nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z', nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const breadRow = storedRow({
      caloriesKcal: 250, proteinG: 12, carbsG: 20, fatG: 10, sodiumMg: 200, sugarG: 1,
      portions: [{label: '1 slice', grams: 28}],
    });
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: async () => ({row: breadRow, origin: 'cache' as const, sourceErrors: []}),
    });
    expect(result?.status).toBe('ready');
    const updateCall = mockQuery.mock.calls.find(([sql]) => (sql as string).includes('set calories'));
    // 2 slices x 28 g = 56 g at 250 kcal per 100 g -> 140 kcal counted.
    expect(updateCall?.[1]?.[1]).toBeCloseTo(140);
    expect(updateCall?.[1]?.at(-1)).toBe('ready');
  });
});

describe('refreshRecipeNutrition missing owner (#1285 tranche 8)', () => {
  test('drops component rows but still counts plain ingredients when the recipe owner row is gone', async () => {
    const mockQuery = createMockQuery();
    const resolvedNames: string[] = [];
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from recipe_versions rv')) {
        return Promise.resolve(
          makeQueryResult([
            versionRow({
              servings: 4,
              calories: 15,
              protein_g: 1.25,
              carbs_g: 0.5,
              fat_g: 0.25,
              fiber_g: 0,
              sugar_g: 0.25,
              sodium_mg: 100,
              prepared_weight_g: 120,
              satiety_score: 50,
              nutrition_status: 'ready',
              nutrition_disclaimer: 'x',
              nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            }),
          ]),
        );
      }
      if (sql.includes('select user_id from recipes')) {
        return Promise.resolve(makeQueryResult([]));
      }
      if (sql.includes('component_recipe_id')) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'row-1',
              kind: 'recipe',
              nutrition_id: null,
              name: 'Yogurt Ranch Dressing',
              quantity: 2,
              unit: null,
              component_recipe_id: 'dressing-1',
              sort_order: 0,
            },
            {
              id: 'row-2',
              kind: 'ingredient',
              nutrition_id: null,
              name: 'Flour',
              quantity: 100,
              unit: 'g',
              component_recipe_id: null,
              sort_order: 1,
            },
          ]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: async (name: string) => {
        resolvedNames.push(name);
        return {
          row: storedRow({normalizedName: 'flour'}),
          origin: 'cache' as const,
          sourceErrors: [],
        };
      },
    });
    expect(result).not.toBeNull();
    expect(resolvedNames).toEqual(['Flour']);
  });
});

describe('refreshRecipeNutrition sparse rows + unknown sugar/sodium (#1285 tranche 6)', () => {
  test('persists null sugar/sodium/fiber when the resolved row lacks them', async () => {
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
            name: 'Broth',
            quantity: 2,
            unit: 'cups',
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          versionRow({
            calories: 120,
            protein_g: 12,
            carbs_g: 4.8,
            fat_g: 2.4,
            fiber_g: null,
            sugar_g: null,
            sodium_mg: null,
            prepared_weight_g: 480,
            satiety_score: 70,
            nutrition_status: 'ready',
            nutrition_disclaimer: 'x',
            nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            nutrition_has_ai_estimate: false,
          }),
        ]),
      );
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: async () => ({
        row: storedRow({sugarG: null, sodiumMg: null, fiberG: null}),
        origin: 'cache' as const,
        sourceErrors: [],
      }),
    });
    expect(result).not.toBeNull();
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('set calories'),
    );
    expect(updateCall).toBeDefined();
    expect(updateCall?.[1]).toContain(null);
  });

  test('maps sparse ingredient rows (missing id/sort_order/kind) during component expansion', async () => {
    const mockQuery = createMockQuery();
    const resolvedNames: string[] = [];
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from recipe_versions rv')) {
        return Promise.resolve(
          makeQueryResult([
            versionRow({
              servings: 4,
              calories: 15,
              protein_g: 1.25,
              carbs_g: 0.5,
              fat_g: 0.25,
              fiber_g: 0,
              sugar_g: 0.25,
              sodium_mg: 100,
              prepared_weight_g: 120,
              satiety_score: 50,
              nutrition_status: 'ready',
              nutrition_disclaimer: 'x',
              nutrition_updated_at: '2024-01-01T00:00:00.000Z',
            }),
          ]),
        );
      }
      if (sql.includes('select user_id from recipes')) {
        return Promise.resolve(makeQueryResult([{user_id: 'user-1'}]));
      }
      if (sql.includes('component_recipe_id')) {
        return Promise.resolve(
          makeQueryResult([
            {
              name: 'Flour',
              quantity: 100,
              unit: 'g',
              nutrition_id: null,
            },
            {
              id: 'row-2',
              kind: 'recipe',
              nutrition_id: null,
              name: 'Some Component',
              quantity: 1,
              unit: null,
              component_recipe_id: 'comp-1',
              sort_order: 1,
            },
          ]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);
    const result = await refreshRecipeNutrition('version-1', mockQuery, {
      resolve: async (name: string) => {
        resolvedNames.push(name);
        return {
          row: storedRow({normalizedName: 'flour'}),
          origin: 'cache' as const,
          sourceErrors: [],
        };
      },
    });
    expect(result).not.toBeNull();
    expect(resolvedNames).toEqual(['Flour']);
  });
});
