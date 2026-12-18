import {jest} from '@jest/globals';

import {
  mapOffProduct,
  OPEN_FOOD_FACTS_ATTRIBUTION,
  searchOpenFoodFacts,
  type OffProduct,
} from './openFoodFacts.js';
import {getNutritionConfig} from './nutritionConfig.js';

const config = getNutritionConfig({});

const oats: OffProduct = {
  code: '3017620422003',
  product_name: 'Rolled oats',
  brands: 'Acme Oats',
  nutriments: {
    'energy-kcal_100g': 389,
    proteins_100g: 16.9,
    carbohydrates_100g: 66.3,
    fiber_100g: 10.6,
    fat_100g: 6.9,
    sodium_100g: 0.002,
    sugars_100g: 0.99,
  },
};

const fetchReturning = (body: unknown, ok = true, status = 200) =>
  jest.fn<typeof fetch>().mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve(body),
  } as Response);

describe('mapOffProduct', () => {
  test('maps nutriments, converting sodium grams to milligrams', () => {
    expect(mapOffProduct(oats)).toMatchObject({
      provenance: 'open_food_facts',
      sourceRef: '3017620422003',
      sourceDataset: null,
      sourceBrand: 'Acme Oats',
      matchedName: 'Rolled oats',
      values: {
        caloriesKcal: 389,
        proteinG: 16.9,
        carbsG: 66.3,
        fiberG: 10.6,
        fatG: 6.9,
        sodiumMg: 2,
        sugarG: 0.99,
      },
    });
  });

  test('missing fiber stays null so net carbs are omitted', () => {
    const candidate = mapOffProduct({
      code: '123',
      product_name: 'Mystery spread',
      nutriments: {'energy-kcal_100g': 500, fat_100g: 40},
    });
    expect(candidate?.values.fiberG).toBeNull();
  });

  test('derives sodium from salt when sodium is absent, and kJ energy to kcal', () => {
    const candidate = mapOffProduct({
      code: '456',
      product_name: 'Salted crackers',
      nutriments: {energy_100g: 2092, salt_100g: 2.5},
    });
    expect(candidate?.values.sodiumMg).toBe(1000);
    expect(candidate?.values.caloriesKcal).toBeCloseTo(500);
  });

  test('returns null for unusable products', () => {
    expect(mapOffProduct({product_name: 'X', nutriments: {}})).toBeNull();
    expect(mapOffProduct({code: '1', nutriments: {}})).toBeNull();
    expect(mapOffProduct({code: '1', product_name: 'X'})).toBeNull();
    expect(
      mapOffProduct({code: '1', product_name: 'X', nutriments: {}}),
    ).toBeNull();
  });

  test('exports the ODbL attribution string for UI reuse', () => {
    expect(OPEN_FOOD_FACTS_ATTRIBUTION).toContain('Open Food Facts');
    expect(OPEN_FOOD_FACTS_ATTRIBUTION).toContain('ODbL');
  });
});

describe('searchOpenFoodFacts', () => {
  test('sends an identifying User-Agent and ranks by score', async () => {
    const fetchFn = fetchReturning({products: [oats]});
    const results = await searchOpenFoodFacts('rolled oats', {config, fetchFn});
    expect(results).toHaveLength(1);
    expect(results[0]?.score).toBe(1);
    const init = fetchFn.mock.calls[0]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>)['User-Agent']).toContain(
      'Eciperay',
    );
    expect(String(fetchFn.mock.calls[0]?.[0])).toContain(
      '/api/v2/search?',
    );
  });

  test('throws on a non-OK response', async () => {
    await expect(
      searchOpenFoodFacts('oats', {config, fetchFn: fetchReturning({}, false, 503)}),
    ).rejects.toThrow('status 503');
  });

  test('handles a response with no products array', async () => {
    await expect(
      searchOpenFoodFacts('oats', {config, fetchFn: fetchReturning({})}),
    ).resolves.toEqual([]);
  });
});

describe('mapOffProduct portions (#1279)', () => {
  test('captures the serving size as a portion', () => {
    const candidate = mapOffProduct({
      ...oats,
      serving_size: '1 slice (28 g)',
      serving_quantity: 28,
    });
    expect(candidate?.portions).toEqual([
      {label: '1 slice (28 g)', grams: 28},
    ]);
  });

  test('a bare gram serving_size yields a serving portion', () => {
    const candidate = mapOffProduct({...oats, serving_size: '40 g'});
    expect(candidate?.portions).toEqual([{label: 'serving', grams: 40}]);
  });

  test('a string serving_quantity is parsed as grams (#1285 tranche 6)', () => {
    const candidate = mapOffProduct({
      ...oats,
      serving_size: '1 slice (28 g)',
      serving_quantity: '28',
    });
    expect(candidate?.portions).toEqual([
      {label: '1 slice (28 g)', grams: 28},
    ]);
  });

  test('no serving data means no portions', () => {
    expect(mapOffProduct(oats)?.portions).toEqual([]);
  });
});

describe('Open Food Facts fallbacks (#1285 tranche 7)', () => {
  test('a serving_quantity without a serving_size labels the portion generically', () => {
    const candidate = mapOffProduct({...oats, serving_quantity: 33});
    expect(candidate?.portions).toEqual([{label: 'serving', grams: 33}]);
  });

  test('search drops products that cannot be mapped', async () => {
    await expect(
      searchOpenFoodFacts('oats', {
        config,
        fetchFn: fetchReturning({products: [{code: '1'}]}),
      }),
    ).resolves.toEqual([]);
  });

  test('search without an injected fetch uses the global fetch and rejects on a dead base URL', async () => {
    await expect(
      searchOpenFoodFacts('oats', {
        config: {...config, offBaseUrl: 'http://127.0.0.1:1'},
      }),
    ).rejects.toThrow();
  });
});
