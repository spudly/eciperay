import {jest} from '@jest/globals';
import type {QueryResult, QueryResultRow} from 'pg';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';

import {
  resolveIngredientNutrition,
  type StoredIngredientNutrition,
} from './ingredientNutritionCache.js';
import type {IngredientNutritionLookupResult} from './ingredientNutritionLookup.js';
import type {NutritionCandidate, Per100gValues} from './types.js';

const NOW = new Date('2026-12-11T12:00:00.000Z');
const now = () => NOW;

const usdaCandidate: NutritionCandidate = {
  provenance: 'usda_fdc',
  sourceRef: '171077',
  sourceDataset: 'foundation',
  sourceBrand: null,
  matchedName: 'Chicken breast',
  portions: [{label: '1 piece', grams: 100}],
  values: {
    caloriesKcal: 120,
    proteinG: 22.5,
    carbsG: 0,
    fiberG: 0,
    fatG: 2.6,
    sodiumMg: 45,
    sugarG: 0,
  },
  score: 1,
};

const offCandidate: NutritionCandidate = {
  ...usdaCandidate,
  provenance: 'open_food_facts',
  sourceRef: '3017620422003',
  sourceDataset: null,
  sourceBrand: 'Acme',
};

const estimateValues: Per100gValues = {
  caloriesKcal: 118,
  proteinG: 21,
  carbsG: 0.5,
  fiberG: 0,
  fatG: 3,
  sodiumMg: 50,
  sugarG: 0.2,
};

type DbRow = Record<string, unknown>;

const dbRow = (overrides: DbRow = {}): DbRow => ({
  id: 'row-1',
  normalized_name: 'chicken breast',
  display_name: 'Chicken breast',
  calories_kcal: 120,
  protein_g: 22.5,
  carbs_g: 0,
  fiber_g: 0,
  fat_g: 2.6,
  sodium_mg: 45,
  sugar_g: 0,
  provenance: 'usda_fdc',
  source_ref: '171077',
  source_dataset: 'foundation',
  source_brand: null,
  match_status: 'auto',
  matched_name: 'Chicken breast',
  portions: [],
  portions_ai_estimate: false,
  last_checked_at: '2026-12-10T00:00:00.000Z',
  ...overrides,
});

const aiEstimateDbRow = (overrides: DbRow = {}): DbRow =>
  dbRow({
    display_name: 'Chicken Breast',
    calories_kcal: 118,
    protein_g: 21,
    carbs_g: 0.5,
    fiber_g: 0,
    fat_g: 3,
    sodium_mg: 50,
    sugar_g: 0.2,
    provenance: 'ai-estimate',
    source_ref: null,
    source_dataset: null,
    source_brand: null,
    matched_name: null,
    ...overrides,
  });

/**
 * Mock query routing on the SQL text: SELECT returns `selectRows`;
 * INSERT/UPGRADE build the returned row from the call params (so the
 * test sees exactly what would be stored); TOUCH returns no rows.
 * Every call is recorded in `calls` as {sql, params}.
 */
const makeCacheQuery = (selectRows: DbRow[]) => {
  const calls: {sql: string; params: unknown[]}[] = [];
  const mockQuery = createMockQuery();
  const impl = (async (sql: string, params: unknown[] = []) => {
    calls.push({sql, params});
    if (sql.includes('select')) {
      return makeQueryResult(selectRows as QueryResultRow[]);
    }
    if (sql.includes('insert into ingredient_nutrition')) {
      const [
        normalized_name, display_name, calories_kcal, protein_g, carbs_g,
        fiber_g, fat_g, sodium_mg, sugar_g, provenance, source_ref,
        source_dataset, source_brand, match_status, matched_name,
        last_checked_at, portions, portions_ai_estimate,
      ] = params as (string | number | boolean | null)[];
      return makeQueryResult([
        {
          id: 'new-row', normalized_name, display_name, calories_kcal,
          protein_g, carbs_g, fiber_g, fat_g, sodium_mg, sugar_g, provenance,
          source_ref, source_dataset, source_brand, match_status,
          matched_name, last_checked_at, portions, portions_ai_estimate,
        } as QueryResultRow,
      ]);
    }
    if (sql.includes('set display_name')) {
      const [
        id, display_name, calories_kcal, protein_g, carbs_g, fiber_g, fat_g,
        sodium_mg, sugar_g, provenance, source_ref, source_dataset,
        source_brand, match_status, matched_name, last_checked_at, portions,
        portions_ai_estimate,
      ] = params as (string | number | boolean | null)[];
      return makeQueryResult([
        {
          id, normalized_name: 'chicken breast', display_name, calories_kcal,
          protein_g, carbs_g, fiber_g, fat_g, sodium_mg, sugar_g, provenance,
          source_ref, source_dataset, source_brand, match_status,
          matched_name, last_checked_at, portions, portions_ai_estimate,
        } as QueryResultRow,
      ]);
    }
    return makeQueryResult([]);
  }) as unknown as (
    text: string,
    params?: unknown[],
  ) => Promise<QueryResult<QueryResultRow>>;
  mockQuery.mockImplementation(impl as typeof mockQuery);
  return {mockQuery, calls};
};

const lookupFn = (result: IngredientNutritionLookupResult) =>
  jest.fn(async (_name: string) => result);

const matched = (
  candidate: NutritionCandidate,
): IngredientNutritionLookupResult => ({
  kind: 'matched',
  normalizedName: 'chicken breast',
  candidate,
  candidates: [candidate],
  sourceErrors: [],
});

const noMatch: IngredientNutritionLookupResult = {
  kind: 'no_match',
  normalizedName: 'chicken breast',
  candidates: [],
  sourceErrors: [],
};

const unconfirmed: IngredientNutritionLookupResult = {
  kind: 'unconfirmed',
  normalizedName: 'chicken breast',
  candidates: [{...usdaCandidate, score: 0.5}],
  sourceErrors: [],
};

const estimateFn = () => jest.fn(async (_name: string) => estimateValues);

const valuesOf = (row: StoredIngredientNutrition) => ({
  caloriesKcal: row.caloriesKcal,
  proteinG: row.proteinG,
  carbsG: row.carbsG,
  fiberG: row.fiberG,
  fatG: row.fatG,
  sodiumMg: row.sodiumMg,
  sugarG: row.sugarG,
  provenance: row.provenance,
  sourceRef: row.sourceRef,
  sourceDataset: row.sourceDataset,
  sourceBrand: row.sourceBrand,
});

describe('resolveIngredientNutrition', () => {
  test('real-source cache hit returns as-is: no lookup, no AI call', async () => {
    const {mockQuery, calls} = makeCacheQuery([dbRow()]);
    const lookup = lookupFn(matched(offCandidate));
    const estimateAi = estimateFn();
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup,
      estimateAi,
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('cache');
    expect(result.row.provenance).toBe('usda_fdc');
    expect(lookup).not.toHaveBeenCalled();
    expect(estimateAi).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
  });

  test('cache miss + USDA match stores the real row, AI never called', async () => {
    const {mockQuery, calls} = makeCacheQuery([]);
    const estimateAi = estimateFn();
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(usdaCandidate)),
      estimateAi,
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('lookup');
    expect(result.row).toMatchObject({
      id: 'new-row',
      provenance: 'usda_fdc',
      sourceRef: '171077',
      sourceDataset: 'foundation',
      matchStatus: 'auto',
      caloriesKcal: 120,
    });
    expect(estimateAi).not.toHaveBeenCalled();
    const insert = calls.find(c => c.sql.includes('insert'));
    expect(insert?.params[9]).toBe('usda_fdc');
  });

  test('both sources miss: ONE AI estimate is generated and stored', async () => {
    const {mockQuery, calls} = makeCacheQuery([]);
    const estimateAi = estimateFn();
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(noMatch),
      estimateAi,
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('ai-estimate');
    expect(estimateAi).toHaveBeenCalledTimes(1);
    expect(estimateAi).toHaveBeenCalledWith('Chicken Breast');
    expect(result.row).toMatchObject({
      provenance: 'ai-estimate',
      sourceRef: null,
      sourceDataset: null,
      sourceBrand: null,
      matchedName: null,
      matchStatus: 'auto',
      caloriesKcal: 118,
      proteinG: 21,
    });
    const insert = calls.find(c => c.sql.includes('insert'));
    expect(insert?.params[9]).toBe('ai-estimate');
    expect(insert?.params[10]).toBeNull();
  });

  test('below-threshold candidates: estimate stored as unconfirmed, candidate values never stored', async () => {
    const {mockQuery} = makeCacheQuery([]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(unconfirmed),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('ai-estimate');
    expect(result.row.matchStatus).toBe('unconfirmed');
    expect(result.row.provenance).toBe('ai-estimate');
    // The stored values are the estimate's, not the weak candidate's.
    expect(result.row.caloriesKcal).toBe(118);
  });

  test('self-upgrade: stored estimate + USDA now hits replaces the row in place', async () => {
    const {mockQuery, calls} = makeCacheQuery([aiEstimateDbRow()]);
    const estimateAi = estimateFn();
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(usdaCandidate)),
      estimateAi,
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('upgraded');
    expect(result.row.id).toBe('row-1');
    expect(valuesOf(result.row)).toEqual({
      caloriesKcal: 120,
      proteinG: 22.5,
      carbsG: 0,
      fiberG: 0,
      fatG: 2.6,
      sodiumMg: 45,
      sugarG: 0,
      provenance: 'usda_fdc',
      sourceRef: '171077',
      sourceDataset: 'foundation',
      sourceBrand: null,
    });
    expect(result.row.matchStatus).toBe('auto');
    expect(result.row.lastCheckedAt).toBe(NOW.toISOString());
    expect(estimateAi).not.toHaveBeenCalled();
    const upgrade = calls.find(c => c.sql.includes('set display_name'));
    expect(upgrade?.params[0]).toBe('row-1');
    expect(calls.some(c => c.sql.includes('insert'))).toBe(false);
  });

  test('self-upgrade: stored estimate + OFF hit (USDA still misses) upgrades to OFF provenance', async () => {
    const {mockQuery} = makeCacheQuery([aiEstimateDbRow()]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(offCandidate)),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('upgraded');
    expect(result.row.provenance).toBe('open_food_facts');
    expect(result.row.sourceRef).toBe('3017620422003');
    expect(result.row.sourceDataset).toBeNull();
  });

  test('self-upgrade re-check miss: stored estimate returned unchanged, zero AI calls, only last_checked_at advances', async () => {
    const {mockQuery, calls} = makeCacheQuery([aiEstimateDbRow()]);
    const estimateAi = estimateFn();
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(noMatch),
      estimateAi,
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('cache');
    expect(estimateAi).not.toHaveBeenCalled();
    expect(valuesOf(result.row)).toEqual({
      caloriesKcal: 118,
      proteinG: 21,
      carbsG: 0.5,
      fiberG: 0,
      fatG: 3,
      sodiumMg: 50,
      sugarG: 0.2,
      provenance: 'ai-estimate',
      sourceRef: null,
      sourceDataset: null,
      sourceBrand: null,
    });
    // Exactly one bookkeeping write, touching only last_checked_at.
    const writes = calls.filter(c => !c.sql.includes('select'));
    expect(writes).toHaveLength(1);
    expect(writes[0]?.sql).toContain('set last_checked_at');
    expect(writes[0]?.params).toEqual(['row-1', NOW.toISOString()]);
  });

  test('self-upgrade re-check with only weak candidates: estimate stands, never regenerated', async () => {
    const {mockQuery, calls} = makeCacheQuery([
      aiEstimateDbRow({match_status: 'unconfirmed'}),
    ]);
    const estimateAi = estimateFn();
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(unconfirmed),
      estimateAi,
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('cache');
    expect(result.row.provenance).toBe('ai-estimate');
    expect(result.row.caloriesKcal).toBe(118);
    expect(estimateAi).not.toHaveBeenCalled();
    // The estimate row itself is never rewritten from a weak
    // candidate — but the candidate IS persisted to the candidates
    // table (#1051 DQ tranche) for the confirmation flow.
    expect(
      calls.some(c => c.sql.includes('insert into ingredient_nutrition (')),
    ).toBe(false);
    expect(calls.some(c => c.sql.includes('set display_name'))).toBe(false);
    const candidateInsert = calls.find(c =>
      c.sql.includes('insert into ingredient_nutrition_candidates'),
    );
    expect(candidateInsert?.params[1]).toBe('usda_fdc');
    expect(candidateInsert?.params[2]).toBe('171077');
  });

  test('fresh unconfirmed estimate persists its candidates for the DQ flow (#1051)', async () => {
    const {mockQuery, calls} = makeCacheQuery([]);
    await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(unconfirmed),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    const candidateInsert = calls.find(c =>
      c.sql.includes('insert into ingredient_nutrition_candidates'),
    );
    expect(candidateInsert?.params[0]).toBe('new-row');
    expect(candidateInsert?.params[1]).toBe('usda_fdc');
    expect(candidateInsert?.params[6]).toBe(0.5);
  });
});

describe('AI portion fallback (#1279)', () => {
  const portionlessCandidate: NutritionCandidate = {
    ...usdaCandidate,
    portions: [],
  };

  test('matched entry with no portions: AI portions stored and flagged', async () => {
    const {mockQuery, calls} = makeCacheQuery([]);
    const estimatePortionsAi = jest.fn(async (_name: string) => [
      {label: '1 clove', grams: 3},
    ]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(portionlessCandidate)),
      estimateAi: estimateFn(),
      estimatePortionsAi,
      now,
    });
    expect(estimatePortionsAi).toHaveBeenCalledTimes(1);
    expect(result.row.portions).toEqual([{label: '1 clove', grams: 3}]);
    expect(result.row.portionsAreAiEstimate).toBe(true);
    const insert = calls.find(c => c.sql.includes('insert'));
    expect(insert?.params[17]).toBe(true);
  });

  test('AI portion failure never fails the resolution: row stores without portions', async () => {
    const {mockQuery} = makeCacheQuery([]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(portionlessCandidate)),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async (_name: string) => {
        throw new Error('ai down');
      }),
      now,
    });
    expect(result.origin).toBe('lookup');
    expect(result.row.portions).toEqual([]);
    expect(result.row.portionsAreAiEstimate).toBe(false);
  });
});

describe('resolveIngredientNutrition storage edge cases (#1285 tranche 3)', () => {
  test('cache hit with a Date last_checked_at serializes to ISO', async () => {
    const {mockQuery} = makeCacheQuery([dbRow({last_checked_at: NOW})]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(usdaCandidate)),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('cache');
    expect(result.row.lastCheckedAt).toBe(NOW.toISOString());
  });

  const makeSequencedQuery = (
    selectResults: DbRow[][],
    writeRows: DbRow[],
  ) => {
    const mockQuery = createMockQuery();
    let selectCount = 0;
    const impl = (async (sql: string) => {
      if (sql.includes('select')) {
        const rows = selectResults[selectCount] ?? [];
        selectCount += 1;
        return makeQueryResult(rows as QueryResultRow[]);
      }
      return makeQueryResult(writeRows as QueryResultRow[]);
    }) as unknown as (
      text: string,
      params?: unknown[],
    ) => Promise<QueryResult<QueryResultRow>>;
    mockQuery.mockImplementation(impl as typeof mockQuery);
    return mockQuery;
  };

  test('insert race: empty insert result falls back to the winning row', async () => {
    const mockQuery = makeSequencedQuery(
      [[], [dbRow({id: 'winner-row'})]],
      [],
    );
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(usdaCandidate)),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('lookup');
    expect(result.row.id).toBe('winner-row');
  });

  test('insert race with no winning row throws', async () => {
    const mockQuery = makeSequencedQuery([[], []], []);
    await expect(
      resolveIngredientNutrition('Chicken Breast', mockQuery, {
        lookup: lookupFn(matched(usdaCandidate)),
        estimateAi: estimateFn(),
        estimatePortionsAi: jest.fn(async () => []),
        now,
      }),
    ).rejects.toThrow(
      'ingredient_nutrition insert returned no row for "chicken breast"',
    );
  });

  test('self-upgrade whose update returns no row throws', async () => {
    const mockQuery = createMockQuery();
    const impl = (async (sql: string) => {
      if (sql.includes('select')) {
        return makeQueryResult([aiEstimateDbRow()] as QueryResultRow[]);
      }
      return makeQueryResult([]);
    }) as unknown as (
      text: string,
      params?: unknown[],
    ) => Promise<QueryResult<QueryResultRow>>;
    mockQuery.mockImplementation(impl as typeof mockQuery);
    await expect(
      resolveIngredientNutrition('Chicken Breast', mockQuery, {
        lookup: lookupFn(matched(usdaCandidate)),
        estimateAi: estimateFn(),
        estimatePortionsAi: jest.fn(async () => []),
        now,
      }),
    ).rejects.toThrow(
      'ingredient_nutrition upgrade returned no row for "chicken breast"',
    );
  });
});

describe('resolveIngredientNutrition default deps and nullish rows (#1285 tranche 8)', () => {
  test('a cache hit with no deps injected uses the default lookup and clock', async () => {
    const {mockQuery, calls} = makeCacheQuery([dbRow()]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery);
    expect(result.origin).toBe('cache');
    expect(calls).toHaveLength(1);
  });

  test('a cache row with a null last_checked_at maps to an empty timestamp', async () => {
    const {mockQuery} = makeCacheQuery([dbRow({last_checked_at: null})]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched(offCandidate)),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('cache');
    expect(result.row.lastCheckedAt).toBe('');
  });

  test('a matched candidate with no portions stores an empty portions list', async () => {
    const {mockQuery, calls} = makeCacheQuery([]);
    const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
      lookup: lookupFn(matched({...usdaCandidate, portions: undefined as never})),
      estimateAi: estimateFn(),
      estimatePortionsAi: jest.fn(async () => []),
      now,
    });
    expect(result.origin).toBe('lookup');
    const insert = calls.find(c => c.sql.includes('insert'));
    expect(insert?.params[16]).toBe('[]');
  });
});

describe('resolveIngredientNutrition default lookup invocation (#1285 tranche 8)', () => {
  test('a cache miss with no lookup or clock injected runs the default lookup and clock', async () => {
    const {mockQuery} = makeCacheQuery([]);
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({ok: true, status: 200, json: async () => ({products: []})}) as never) as typeof fetch;
    try {
      const result = await resolveIngredientNutrition('Chicken Breast', mockQuery, {
        estimateAi: estimateFn(),
        estimatePortionsAi: jest.fn(async () => []),
      });
      expect(result.origin).toBe('ai-estimate');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
