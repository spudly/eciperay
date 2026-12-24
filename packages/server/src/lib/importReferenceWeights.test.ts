import {createMockQuery} from '../test/mockQuery.js';
import {makeQueryResult} from '../test/fixtures/queryResult.js';

import {loadReferenceWeightsForImport} from './importReferenceWeights.js';

describe('loadReferenceWeightsForImport (#1384)', () => {
  test('loads the DB store when a quantity-less garnish line is present', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {lookup_key: 'zest', kind: 'garnish', grams: 2},
        {lookup_key: 'icing', kind: 'garnish', grams: 5},
      ]),
    );
    const weights = await loadReferenceWeightsForImport(
      [{name: 'lemon zest', quantity: null, notes: 'for decoration'}],
      mockQuery,
    );
    expect(weights?.garnish).toEqual({zest: 2, icing: 5});
    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(String(mockQuery.mock.calls[0]?.[0])).toContain(
      'count_item_reference_weights',
    );
  });

  test('does not query the store when no line can take a garnish default', async () => {
    const mockQuery = createMockQuery();
    const weights = await loadReferenceWeightsForImport(
      [
        {name: 'pasta', quantity: 200, notes: null},
        // Substantive quantity-less lines stay quantity-less: no
        // default exists for them, so no store load is needed.
        {name: 'flour', quantity: null, notes: null},
        {name: 'salt', quantity: null, notes: 'to taste'},
        {name: 'lemon zest', quantity: 1, notes: null},
      ],
      mockQuery,
    );
    expect(weights).toBeUndefined();
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('a failed store load yields the empty store, not an error', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValueOnce(new Error('table missing'));
    const weights = await loadReferenceWeightsForImport(
      [{name: 'lemon zest', quantity: null, notes: null}],
      mockQuery,
    );
    expect(weights?.garnish).toEqual({});
  });
});
