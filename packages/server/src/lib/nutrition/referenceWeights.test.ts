import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';

import {
  loadReferenceWeights,
  referenceWeightsFromRows,
} from './referenceWeights.js';

describe('referenceWeightsFromRows (#1382)', () => {
  test('builds count, whole (with sizes), and part stores from DB rows', () => {
    const weights = referenceWeightsFromRows([
      {lookup_key: 'egg', kind: 'count', grams: 50},
      {
        lookup_key: 'orange',
        kind: 'whole',
        grams: 140,
        grams_small: 96,
        grams_medium: 140,
        grams_large: 184,
      },
      {lookup_key: 'blueberry', kind: 'whole', grams: '1.5'},
      {lookup_key: 'lemon slice', kind: 'part', grams: 7},
    ]);
    expect(weights.count).toEqual({egg: 50});
    expect(weights.whole['orange']).toEqual({
      defaultGrams: 140,
      sizes: {small: 96, medium: 140, large: 184},
    });
    expect(weights.whole['blueberry']).toEqual({defaultGrams: 1.5});
    expect(weights.part).toEqual({'lemon slice': 7});
  });

  test('skips rows without a usable key or gram weight', () => {
    const weights = referenceWeightsFromRows([
      {lookup_key: 'x', kind: 'whole', grams: 0},
      {kind: 'whole', grams: 10},
      {lookup_key: 'y', kind: 'mystery', grams: 10},
    ]);
    expect(weights).toEqual({count: {}, whole: {}, part: {}});
  });
});

describe('loadReferenceWeights (#1382)', () => {
  test('queries the DB store', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {lookup_key: 'egg', kind: 'count', grams: 50},
      ] as never),
    );
    const weights = await loadReferenceWeights(mockQuery as never);
    expect(weights.count).toEqual({egg: 50});
    expect(mockQuery.mock.calls[0]?.[0]).toContain(
      'count_item_reference_weights',
    );
  });
});
