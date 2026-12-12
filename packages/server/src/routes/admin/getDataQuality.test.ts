import {jest} from '@jest/globals';
import type {Response} from 'express';
import type {QueryResultRow} from 'pg';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {GET_RECIPE_DETAILS_BATCH_SQL} from '../recipes/queries.js';

import {getDataQuality} from './getDataQuality.js';

const OWNER_ID = 'owner-uuid-1';
const OWNER_EMAIL = 'owner@example.com';

type Candidate = {
  recipe_id: string;
  owner_id: string;
  owner_email: string;
  has_image: boolean;
  has_provenance: boolean;
  has_ingredients: boolean;
  has_instructions: boolean;
};

const candidate = (overrides: Partial<Candidate> = {}): Candidate => ({
  recipe_id: 'recipe-uuid-1',
  owner_id: OWNER_ID,
  owner_email: OWNER_EMAIL,
  // Default candidate carries signals that require a detail load.
  has_image: false,
  has_provenance: false,
  has_ingredients: true,
  has_instructions: true,
  ...overrides,
});

type DataQualityBody = {
  items: {recipeId: string; ownerEmail: string; issues: string[]}[];
};

const makeRes = () => {
  const json = jest.fn<(body: DataQualityBody) => void>();
  return {res: {json} as unknown as Response, json};
};

/**
 * Query-counting fake (#957, following the #644 pattern): answers the
 * candidate query from `candidates` and the batched detail query from
 * `detailRowsById`, keyed by the ids actually requested. Any other
 * query — in particular a per-recipe detail query — resolves empty,
 * and the tests assert on the recorded calls directly.
 */
const createDataQualityMockQuery = (
  candidates: Candidate[],
  detailRowsById: Map<string, QueryResultRow>,
) => {
  const mockQuery = createMockQuery();
  mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
    if (sql.includes('as recipe_id')) {
      return Promise.resolve(makeQueryResult(candidates));
    }
    if (sql === GET_RECIPE_DETAILS_BATCH_SQL) {
      const requested = (params?.[0] as string[] | undefined) ?? [];
      return Promise.resolve(
        makeQueryResult(
          requested.flatMap(id => {
            const row = detailRowsById.get(id);
            return row ? [row] : [];
          }),
        ),
      );
    }
    return Promise.resolve(makeQueryResult([]));
  }) as typeof mockQuery);
  return mockQuery;
};

const detailRowFor = (recipeId: string) =>
  makeRecipeDetailRow({id: recipeId}) as unknown as QueryResultRow;

describe('getDataQuality', () => {
  test('issues a constant number of queries regardless of recipe count, with no per-recipe queries (#957)', async () => {
    const buildMock = (ids: string[]) =>
      createDataQualityMockQuery(
        ids.map(id => candidate({recipe_id: id})),
        new Map(ids.map(id => [id, detailRowFor(id)])),
      );

    const oneId = ['recipe-uuid-1'];
    const oneMock = buildMock(oneId);
    const oneRes = makeRes();
    await getDataQuality(oneRes.res, oneMock);

    const manyIds = [
      'recipe-uuid-1',
      'recipe-uuid-2',
      'recipe-uuid-3',
      'recipe-uuid-4',
      'recipe-uuid-5',
    ];
    const manyMock = buildMock(manyIds);
    const manyRes = makeRes();
    await getDataQuality(manyRes.res, manyMock);

    // One candidate query + one batched detail query at both scales,
    // plus the one constant nutrition-matches query (#1051).
    expect(oneMock.mock.calls).toHaveLength(3);
    expect(manyMock.mock.calls).toHaveLength(oneMock.mock.calls.length);

    for (const mock of [oneMock, manyMock]) {
      const detailCalls = mock.mock.calls.filter(
        ([sql]) => sql === GET_RECIPE_DETAILS_BATCH_SQL,
      );
      // The only detail query is the batched any-id variant, called
      // once with the full id list — never the per-recipe query.
      expect(detailCalls).toHaveLength(1);
      expect(detailCalls[0]?.[0]).toBe(GET_RECIPE_DETAILS_BATCH_SQL);
      expect(GET_RECIPE_DETAILS_BATCH_SQL).toContain('r.id = any($1)');
      expect(GET_RECIPE_DETAILS_BATCH_SQL).not.toContain('r.user_id = $2');
      for (const [sql] of mock.mock.calls) {
        expect(sql).not.toMatch(/where r\.id = \$1 and r\.user_id = \$2/);
      }
    }
    expect(manyMock.mock.calls[1]?.[1]).toEqual([manyIds]);

    // Both scales return one queue item per (issue-carrying) recipe.
    expect(oneRes.json.mock.calls[0]?.[0].items).toHaveLength(1);
    expect(manyRes.json.mock.calls[0]?.[0].items).toHaveLength(
      manyIds.length,
    );
  });

  test('returns the queue in candidate order with identical content, even when detail rows arrive out of order', async () => {
    const ids = ['recipe-uuid-2', 'recipe-uuid-1'];
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('as recipe_id')) {
        return Promise.resolve(
          makeQueryResult(ids.map(id => candidate({recipe_id: id}))),
        );
      }
      if (sql === GET_RECIPE_DETAILS_BATCH_SQL) {
        // Deliberately reversed relative to candidate order.
        return Promise.resolve(
          makeQueryResult([...ids].reverse().map(id => detailRowFor(id))),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    const {res, json} = makeRes();
    await getDataQuality(res, mockQuery);

    const items = json.mock.calls[0]?.[0].items as {
      recipeId: string;
      ownerEmail: string;
      issues: string[];
    }[];
    expect(items.map(item => item.recipeId)).toEqual(ids);
    for (const item of items) {
      expect(item.ownerEmail).toBe(OWNER_EMAIL);
      expect(item.issues).toEqual(
        expect.arrayContaining(['no-image', 'no-provenance']),
      );
    }
  });

  test('skips the detail load entirely for a provably clean candidate', async () => {
    const mockQuery = createDataQualityMockQuery(
      [
        candidate({
          has_image: true,
          has_provenance: true,
          has_ingredients: false,
          has_instructions: false,
        }),
      ],
      new Map(),
    );
    const {res, json} = makeRes();
    await getDataQuality(res, mockQuery);

    // Only the candidate query ran for the queue; no detail query
    // was issued. (The second call is the constant #1051
    // nutrition-matches query, which is not a detail load.)
    expect(mockQuery.mock.calls).toHaveLength(2);
    expect(json.mock.calls[0]?.[0].items).toEqual([]);
  });

  test('loads only the candidates that are not provably clean, in one batched query', async () => {
    const cleanId = 'recipe-uuid-clean';
    const dirtyId = 'recipe-uuid-dirty';
    const mockQuery = createDataQualityMockQuery(
      [
        candidate({
          recipe_id: cleanId,
          has_image: true,
          has_provenance: true,
          has_ingredients: false,
          has_instructions: false,
        }),
        candidate({recipe_id: dirtyId}),
      ],
      new Map([[dirtyId, detailRowFor(dirtyId)]]),
    );
    const {res, json} = makeRes();
    await getDataQuality(res, mockQuery);

    // Candidate query + one batched detail query + the constant
    // #1051 nutrition-matches query.
    expect(mockQuery.mock.calls).toHaveLength(3);
    expect(mockQuery.mock.calls[1]?.[1]).toEqual([[dirtyId]]);
    const items = json.mock.calls[0]?.[0].items as {recipeId: string}[];
    expect(items.map(item => item.recipeId)).toEqual([dirtyId]);
  });

  test('skips a candidate whose detail row has vanished from the batched result', async () => {
    const mockQuery = createDataQualityMockQuery(
      [candidate()],
      new Map(),
    );
    const {res, json} = makeRes();
    await getDataQuality(res, mockQuery);
    expect(json.mock.calls[0]?.[0].items).toEqual([]);
  });
});
