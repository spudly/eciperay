import type {QueryResult, QueryResultRow} from 'pg';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';

import {
  confirmNutritionCandidate,
  listNutritionCandidates,
  rejectNutritionCandidates,
  replaceNutritionCandidates,
} from './nutritionCandidates.js';
import type {NutritionCandidate} from './types.js';

const candidate: NutritionCandidate = {
  provenance: 'open_food_facts',
  sourceRef: '3017620422003',
  sourceDataset: null,
  sourceBrand: 'Nutella',
  matchedName: 'Hazelnut spread',
  score: 0.5,
  values: {
    caloriesKcal: 539,
    proteinG: 6.3,
    carbsG: 57.5,
    fiberG: 3.4,
    fatG: 30.9,
    sodiumMg: 42,
    sugarG: 56.3,
  },
};

const candidateDbRow = {
  id: 'candidate-1',
  provenance: 'open_food_facts',
  source_ref: '3017620422003',
  source_dataset: null,
  source_brand: 'Nutella',
  matched_name: 'Hazelnut spread',
  score: 0.5,
  calories_kcal: 539,
  protein_g: 6.3,
  carbs_g: 57.5,
  fiber_g: 3.4,
  fat_g: 30.9,
  sodium_mg: 42,
  sugar_g: 56.3,
};

type Call = {sql: string; params: unknown[]};

/**
 * Mock query routing on SQL text, following the cache test pattern:
 * candidate selects return `candidateRows`; the confirm/reject
 * updates return one row when `updateRows` is non-empty.
 */
const makeCandidateQuery = (
  candidateRows: Record<string, unknown>[],
  updateRows: Record<string, unknown>[] = [{id: 'nutrition-1'}],
) => {
  const calls: Call[] = [];
  const mockQuery = createMockQuery();
  const impl = (async (sql: string, params: unknown[] = []) => {
    calls.push({sql, params});
    if (sql.includes('from ingredient_nutrition_candidates')) {
      return makeQueryResult(candidateRows as QueryResultRow[]);
    }
    if (sql.includes("match_status = 'confirmed'")) {
      return makeQueryResult(updateRows as QueryResultRow[]);
    }
    if (sql.includes("match_status = 'auto'")) {
      return makeQueryResult(updateRows as QueryResultRow[]);
    }
    return makeQueryResult([]);
  }) as unknown as (
    text: string,
    params?: unknown[],
  ) => Promise<QueryResult<QueryResultRow>>;
  mockQuery.mockImplementation(impl as typeof mockQuery);
  return {mockQuery, calls};
};

describe('replaceNutritionCandidates', () => {
  test('replaces the pending set: delete, then one insert per candidate', async () => {
    const {mockQuery, calls} = makeCandidateQuery([]);
    await replaceNutritionCandidates('nutrition-1', [candidate], mockQuery);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.sql).toContain('delete from ingredient_nutrition_candidates');
    expect(calls[0]?.params).toEqual(['nutrition-1']);
    expect(calls[1]?.sql).toContain('insert into ingredient_nutrition_candidates');
    expect(calls[1]?.params[1]).toBe('open_food_facts');
    expect(calls[1]?.params[2]).toBe('3017620422003');
    expect(calls[1]?.params[6]).toBe(0.5);
  });
});

describe('listNutritionCandidates', () => {
  test('maps stored rows to candidates, best score first (SQL order)', async () => {
    const {mockQuery} = makeCandidateQuery([candidateDbRow]);
    const result = await listNutritionCandidates('nutrition-1', mockQuery);
    expect(result).toEqual([
      {
        id: 'candidate-1',
        provenance: 'open_food_facts',
        sourceRef: '3017620422003',
        sourceDataset: null,
        sourceBrand: 'Nutella',
        matchedName: 'Hazelnut spread',
        score: 0.5,
        portions: [],
        values: {
          caloriesKcal: 539,
          proteinG: 6.3,
          carbsG: 57.5,
          fiberG: 3.4,
          fatG: 30.9,
          sodiumMg: 42,
          sugarG: 56.3,
        },
      },
    ]);
  });
});

describe('confirmNutritionCandidate', () => {
  test('upgrades the estimate row in place and clears the pending set', async () => {
    const {mockQuery, calls} = makeCandidateQuery([candidateDbRow]);
    const result = await confirmNutritionCandidate(
      'nutrition-1',
      'candidate-1',
      mockQuery,
      new Date('2026-12-12T00:00:00.000Z'),
    );
    expect(result.outcome).toBe('confirmed');
    const update = calls.find(c => c.sql.includes("match_status = 'confirmed'"));
    expect(update?.params[0]).toBe('nutrition-1');
    expect(update?.params[1]).toBe('Hazelnut spread');
    expect(update?.params[9]).toBe('open_food_facts');
    expect(update?.params[10]).toBe('3017620422003');
    expect(
      calls.some(c =>
        c.sql.includes('delete from ingredient_nutrition_candidates'),
      ),
    ).toBe(true);
  });

  test('unknown candidate id reports not-found and writes nothing', async () => {
    const {mockQuery, calls} = makeCandidateQuery([]);
    const result = await confirmNutritionCandidate(
      'nutrition-1',
      'candidate-x',
      mockQuery,
    );
    expect(result).toEqual({outcome: 'not-found'});
    expect(
      calls.some(c => c.sql.includes("match_status = 'confirmed'")),
    ).toBe(false);
  });
});

describe('rejectNutritionCandidates', () => {
  test('marks the estimate settled (auto) and clears the pending set', async () => {
    const {mockQuery, calls} = makeCandidateQuery([]);
    const result = await rejectNutritionCandidates('nutrition-1', mockQuery);
    expect(result).toEqual({outcome: 'rejected'});
    expect(calls.some(c => c.sql.includes("match_status = 'auto'"))).toBe(true);
    expect(
      calls.some(c =>
        c.sql.includes('delete from ingredient_nutrition_candidates'),
      ),
    ).toBe(true);
  });

  test('unknown nutrition id reports not-found', async () => {
    const {mockQuery} = makeCandidateQuery([], []);
    const result = await rejectNutritionCandidates('nutrition-x', mockQuery);
    expect(result).toEqual({outcome: 'not-found'});
  });
});

describe('nutritionCandidates coverage edges (#1285)', () => {
  test('list filters malformed portions out of the stored JSON', async () => {
    const row = {
      ...candidateDbRow,
      portions: JSON.stringify([
        {label: '1 tbsp', grams: 15},
        {label: 'missing grams'},
        {grams: 10},
        'not-an-object',
        null,
        {label: '1 cup', grams: 240},
      ]),
    };
    const {mockQuery} = makeCandidateQuery([row]);
    const result = await listNutritionCandidates('nutrition-1', mockQuery);
    expect(result[0]?.portions).toEqual([
      {label: '1 tbsp', grams: 15},
      {label: '1 cup', grams: 240},
    ]);
  });

  test('confirm reports not-found when the upgrade update matches no row', async () => {
    const {mockQuery, calls} = makeCandidateQuery([candidateDbRow], []);
    const result = await confirmNutritionCandidate(
      'nutrition-1',
      'candidate-1',
      mockQuery,
    );
    expect(result).toEqual({outcome: 'not-found'});
    expect(
      calls.some(c =>
        c.sql.includes('delete from ingredient_nutrition_candidates'),
      ),
    ).toBe(false);
  });
});
