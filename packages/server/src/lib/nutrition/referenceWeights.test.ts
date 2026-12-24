import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';

import {
  EMPTY_REFERENCE_WEIGHTS,
  hasReferenceWeights,
  loadReferenceWeights,
  loadReferenceWeightsSafely,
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
      {lookup_key: 'protein powder scoop', kind: 'serving', grams: 30},
    ]);
    expect(weights.count).toEqual({egg: 50});
    expect(weights.whole['orange']).toEqual({
      defaultGrams: 140,
      sizes: {small: 96, medium: 140, large: 184},
    });
    expect(weights.whole['blueberry']).toEqual({defaultGrams: 1.5});
    expect(weights.part).toEqual({'lemon slice': 7});
    expect(weights.serving).toEqual({'protein powder scoop': 30});
  });

  test('skips rows with a blank key', () => {
    expect(
      referenceWeightsFromRows([{lookup_key: '  ', kind: 'count', grams: 5}]),
    ).toEqual({count: {}, whole: {}, part: {}, serving: {}, garnish: {}});
  });

  test('hasReferenceWeights detects any populated store', () => {
    expect(hasReferenceWeights(EMPTY_REFERENCE_WEIGHTS)).toBe(false);
    expect(
      hasReferenceWeights({
        count: {egg: 50},
        whole: {},
        part: {},
        serving: {},
        garnish: {},
      }),
    ).toBe(true);
    expect(
      hasReferenceWeights({
        count: {},
        whole: {orange: {defaultGrams: 140}},
        part: {},
        serving: {},
        garnish: {},
      }),
    ).toBe(true);
    expect(
      hasReferenceWeights({
        count: {},
        whole: {},
        part: {'lemon slice': 7},
        serving: {},
        garnish: {},
      }),
    ).toBe(true);
  });

  test('hasReferenceWeights detects a serving-only store (#1383)', () => {
    expect(
      hasReferenceWeights({
        count: {},
        whole: {},
        part: {},
        serving: {'protein powder scoop': 30},
        garnish: {},
      }),
    ).toBe(true);
  });

  test('hasReferenceWeights detects a garnish-only store (#1384)', () => {
    expect(
      hasReferenceWeights({
        count: {},
        whole: {},
        part: {},
        serving: {},
        garnish: {zest: 2},
      }),
    ).toBe(true);
  });

  test('maps garnish rows into the garnish store (#1384)', () => {
    const weights = referenceWeightsFromRows([
      {lookup_key: 'Zest', kind: 'garnish', grams: 2},
      {lookup_key: 'icing', kind: 'garnish', grams: '5'},
    ]);
    expect(weights.garnish).toEqual({zest: 2, icing: 5});
  });

  test('loadReferenceWeightsSafely returns the empty store on failure', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue(new Error('table missing'));
    await expect(
      loadReferenceWeightsSafely(mockQuery as never),
    ).resolves.toEqual(EMPTY_REFERENCE_WEIGHTS);
  });

  test('skips rows without a usable key or gram weight', () => {
    const weights = referenceWeightsFromRows([
      {lookup_key: 'x', kind: 'whole', grams: 0},
      {kind: 'whole', grams: 10},
      {lookup_key: 'y', kind: 'mystery', grams: 10},
    ]);
    expect(weights).toEqual({count: {}, whole: {}, part: {}, serving: {}, garnish: {}});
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
