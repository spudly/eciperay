import {jest} from '@jest/globals';

import {
  mapFdcFood,
  rankUsdaCandidates,
  searchFoodDataCentral,
  type FdcFood,
} from './foodDataCentral.js';
import {getNutritionConfig} from './nutritionConfig.js';

const nutrients = (
  entries: [string, number, string][],
): FdcFood['foodNutrients'] =>
  entries.map(([nutrientNumber, value, unitName]) => ({
    nutrientNumber,
    value,
    unitName,
  }));

const foundationChicken: FdcFood = {
  fdcId: 171077,
  description: 'Chicken breast',
  dataType: 'Foundation',
  foodNutrients: nutrients([
    ['1008', 120, 'KCAL'],
    ['1003', 22.5, 'G'],
    ['1005', 0, 'G'],
    ['1079', 0, 'G'],
    ['1004', 2.6, 'G'],
    ['1093', 45, 'MG'],
    ['2000', 0, 'G'],
  ]),
};

const brandedChicken: FdcFood = {
  fdcId: 200001,
  description: 'Chicken breast',
  dataType: 'Branded',
  brandName: 'Acme',
  foodNutrients: nutrients([
    ['1008', 150, 'KCAL'],
    ['1003', 20, 'G'],
  ]),
};

const configWithKey = getNutritionConfig({USDA_FDC_API_KEY: 'test-key'});

const fetchReturning = (body: unknown, ok = true, status = 200) =>
  jest.fn<typeof fetch>().mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve(body),
  } as Response);

describe('mapFdcFood', () => {
  test('maps nutrient numbers to per-100g values and records provenance', () => {
    const candidate = mapFdcFood(foundationChicken);
    expect(candidate).toMatchObject({
      provenance: 'usda_fdc',
      sourceRef: '171077',
      sourceDataset: 'foundation',
      sourceBrand: null,
      matchedName: 'Chicken breast',
      values: {
        caloriesKcal: 120,
        proteinG: 22.5,
        carbsG: 0,
        fiberG: 0,
        fatG: 2.6,
        sodiumMg: 45,
        sugarG: 0,
      },
    });
  });

  test('converts a kJ-only energy entry to kcal', () => {
    const candidate = mapFdcFood({
      fdcId: 1,
      description: 'Rice',
      dataType: 'SR Legacy',
      foodNutrients: nutrients([['1008', 418.4, 'KJ']]),
    });
    expect(candidate?.sourceDataset).toBe('sr_legacy');
    expect(candidate?.values.caloriesKcal).toBeCloseTo(100);
  });

  test('records the brand for branded foods', () => {
    expect(mapFdcFood(brandedChicken)?.sourceBrand).toBe('Acme');
    expect(mapFdcFood(brandedChicken)?.sourceDataset).toBe('branded');
  });

  test('returns null for unusable foods', () => {
    expect(mapFdcFood({description: 'X', dataType: 'Foundation'})).toBeNull();
    expect(mapFdcFood({fdcId: 1, dataType: 'Foundation'})).toBeNull();
    expect(
      mapFdcFood({fdcId: 1, description: 'X', dataType: 'Survey (FNDDS)'}),
    ).toBeNull();
    expect(
      mapFdcFood({
        fdcId: 1,
        description: 'X',
        dataType: 'Foundation',
        foodNutrients: [],
      }),
    ).toBeNull();
  });
});

describe('rankUsdaCandidates', () => {
  test('orders Foundation before SR Legacy before Branded regardless of score', () => {
    const candidates = [brandedChicken, foundationChicken]
      .map(mapFdcFood)
      .filter(c => c !== null);
    const ranked = rankUsdaCandidates('chicken breast', candidates);
    expect(ranked.map(c => c.sourceDataset)).toEqual(['foundation', 'branded']);
  });
});

describe('searchFoodDataCentral', () => {
  test('returns no candidates and makes no call when the key is absent', async () => {
    const fetchFn = fetchReturning({foods: [foundationChicken]});
    await expect(
      searchFoodDataCentral('chicken breast', {
        config: getNutritionConfig({}),
        fetchFn,
      }),
    ).resolves.toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test('queries the search endpoint with the key and dataset preference', async () => {
    const fetchFn = fetchReturning({foods: [brandedChicken, foundationChicken]});
    const results = await searchFoodDataCentral('chicken breast', {
      config: configWithKey,
      fetchFn,
    });
    expect(results[0]?.sourceDataset).toBe('foundation');
    const url = String(fetchFn.mock.calls[0]?.[0]);
    expect(url).toContain('https://api.nal.usda.gov/fdc/v1/foods/search?');
    expect(url).toContain('api_key=test-key');
    expect(url).toContain('dataType=Foundation%2CSR+Legacy%2CBranded');
  });

  test('throws on a non-OK response so the lookup can fall through', async () => {
    await expect(
      searchFoodDataCentral('rice', {
        config: configWithKey,
        fetchFn: fetchReturning({}, false, 429),
      }),
    ).rejects.toThrow('status 429');
  });

  test('handles a response with no foods array', async () => {
    await expect(
      searchFoodDataCentral('rice', {
        config: configWithKey,
        fetchFn: fetchReturning({}),
      }),
    ).resolves.toEqual([]);
  });
});

describe('mapFdcFood portions (#1279)', () => {
  test('captures foodPortions normalized to one portion', () => {
    const candidate = mapFdcFood({
      ...foundationChicken,
      foodPortions: [
        {amount: 1, gramWeight: 3, portionDescription: '1 clove'},
        {amount: 2, gramWeight: 100, portionDescription: '2 pieces'},
        {amount: 1, gramWeight: 0, portionDescription: 'bad'},
        {gramWeight: 10, portionDescription: 'no amount'},
      ],
    });
    expect(candidate?.portions).toEqual([
      {label: '1 clove', grams: 3},
      {label: '2 pieces', grams: 50},
    ]);
  });

  test('branded serving size becomes a portion when foodPortions are absent', () => {
    const candidate = mapFdcFood({
      ...brandedChicken,
      servingSize: 28,
      servingSizeUnit: 'g',
      householdServingFullText: '1 slice',
    });
    expect(candidate?.portions).toEqual([{label: '1 slice', grams: 28}]);
  });
});

describe('mapFdcFood portion label fallbacks (#1285 tranche 5)', () => {
  test('labels a portion from its measure unit name when no description or modifier is present', () => {
    const candidate = mapFdcFood({
      ...foundationChicken,
      foodPortions: [
        {amount: 1, gramWeight: 50, measureUnit: {name: 'cup'}},
      ],
    });
    expect(candidate?.portions).toEqual([{label: 'cup', grams: 50}]);
  });

  test('returns null for a food with no dataType', () => {
    expect(mapFdcFood({fdcId: 7, description: 'Mystery food'})).toBeNull();
  });
});

describe('mapFdcFood portion and brand fallbacks (#1285 tranche 7)', () => {
  test('labels a portion from its modifier when no description is present', () => {
    const candidate = mapFdcFood({
      ...foundationChicken,
      foodPortions: [{amount: 1, gramWeight: 30, modifier: 'heaped'}],
    });
    expect(candidate?.portions).toEqual([{label: 'heaped', grams: 30}]);
  });

  test('labels a portion plainly when it carries no label fields at all', () => {
    const candidate = mapFdcFood({
      ...foundationChicken,
      foodPortions: [{amount: 2, gramWeight: 80}],
    });
    expect(candidate?.portions).toEqual([{label: 'portion', grams: 40}]);
  });

  test('serving fallback uses the generic label and no unit when neither is stated', () => {
    const candidate = mapFdcFood({
      ...brandedChicken,
      servingSize: 45,
      servingSizeUnit: undefined,
      householdServingFullText: undefined,
    });
    expect(candidate?.portions).toEqual([{label: 'serving', grams: 45}]);
  });

  test('serving fallback accepts the spelled-out gram unit', () => {
    const candidate = mapFdcFood({
      ...brandedChicken,
      servingSize: 45,
      servingSizeUnit: 'Gram',
      householdServingFullText: '1 pack',
    });
    expect(candidate?.portions).toEqual([{label: '1 pack', grams: 45}]);
  });

  test('serving fallback rejects a non-gram serving unit', () => {
    const candidate = mapFdcFood({
      ...brandedChicken,
      servingSize: 45,
      servingSizeUnit: 'oz',
    });
    expect(candidate?.portions).toEqual([]);
  });

  test('brand falls back to the brand owner, then to null', () => {
    expect(
      mapFdcFood({...brandedChicken, brandName: undefined, brandOwner: 'Acme Foods'})
        ?.sourceBrand,
    ).toBe('Acme Foods');
    expect(
      mapFdcFood({...brandedChicken, brandName: undefined, brandOwner: undefined})
        ?.sourceBrand,
    ).toBeNull();
  });

  test('ranking treats a missing dataset as branded on both sides of the sort', () => {
    const bare = (matchedName: string) => ({
      provenance: 'usda_fdc' as const,
      sourceRef: '1',
      sourceDataset: null,
      sourceBrand: null,
      matchedName,
      values: {
        caloriesKcal: 100,
        proteinG: 10,
        carbsG: 0,
        fiberG: 0,
        fatG: 2,
        sodiumMg: 10,
        sugarG: 0,
      },
      portions: [],
      score: 0,
    });
    const ranked = rankUsdaCandidates('chicken breast', [
      bare('Chicken breast raw'),
      bare('Chicken breast'),
    ]);
    expect(ranked).toHaveLength(2);
    expect(ranked.map(candidate => candidate.matchedName).sort()).toEqual([
      'Chicken breast',
      'Chicken breast raw',
    ]);
  });
});

describe('foodDataCentral nullish edges (#1285 tranche 8)', () => {
  test('mapFdcFood treats a food with no nutrient list as all-unknown values', () => {
    const candidate = mapFdcFood({
      fdcId: 42,
      description: 'Mystery food',
      dataType: 'Foundation',
      foodNutrients: undefined,
    });
    // Every value unknown makes the food unusable, so it maps to null —
    // the nutrient-list fallback is what produces those unknowns.
    expect(candidate).toBeNull();
  });

  test('searchFoodDataCentral falls back to the global fetch when no fetchFn is injected', async () => {
    const fetchFn = fetchReturning({foods: [foundationChicken]});
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchFn as never;
    try {
      const results = await searchFoodDataCentral('chicken breast', {config: configWithKey});
      expect(results).toHaveLength(1);
      expect(fetchFn).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
