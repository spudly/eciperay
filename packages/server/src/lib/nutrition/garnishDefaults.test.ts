import {
  applyGarnishDefaultQuantity,
  ASSUMED_GARNISH_QUANTITY_NOTE,
  garnishDefaultForIngredient,
  garnishDefaultGrams,
} from './garnishDefaults.js';
import type {ReferenceWeights} from './referenceWeights.js';

// Mirror of the DB seed (migration 047) for the entries these tests
// exercise: in production the store is loaded from
// count_item_reference_weights, never from code (#1384).
const W: ReferenceWeights = {
  count: {},
  whole: {},
  part: {},
  serving: {},
  garnish: {zest: 2, icing: 5, sprinkles: 2, 'citrus slice': 7, garnish: 2},
};

describe('garnishDefaultGrams (#1384)', () => {
  test('assigns the zest default (~1 tsp / ~2 g)', () => {
    expect(garnishDefaultGrams('lemon zest', 'for decoration', W)).toBe(2);
    expect(garnishDefaultGrams('orange zest', null, W)).toBe(2);
  });

  test('assigns the icing drizzle default (~5 g)', () => {
    expect(garnishDefaultGrams('white writing icing', 'for decoration', W)).toBe(
      5,
    );
    expect(garnishDefaultGrams('chocolate frosting', null, W)).toBe(5);
  });

  test('assigns the sprinkle and citrus slice defaults', () => {
    expect(garnishDefaultGrams('rainbow sprinkles', null, W)).toBe(2);
    expect(garnishDefaultGrams('lemon slice', null, W)).toBe(7);
    expect(garnishDefaultGrams('lime wedge', 'for garnish', W)).toBe(7);
  });

  test('assigns a generic small default when notes say garnish/decoration', () => {
    expect(garnishDefaultGrams('parsley', 'for garnish', W)).toBe(2);
    expect(garnishDefaultGrams('mint leaves', 'for decoration', W)).toBe(2);
  });

  test('leaves substantive quantity-less ingredients alone', () => {
    expect(garnishDefaultGrams('flour', null, W)).toBeNull();
    expect(garnishDefaultGrams('chicken breast', null, W)).toBeNull();
    expect(garnishDefaultGrams('parsley', null, W)).toBeNull();
    expect(garnishDefaultGrams('broth', 'homemade', W)).toBeNull();
  });

  test('assigns no default when the store has no entry for the class', () => {
    // Amounts are store data, never code constants: an empty store
    // means no default, however garnish-class the line is.
    expect(garnishDefaultGrams('lemon zest', 'for decoration')).toBeNull();
    expect(
      garnishDefaultGrams('parsley', 'for garnish', {
        ...W,
        garnish: {zest: 2},
      }),
    ).toBeNull();
  });

  test('never defaults a to-taste line', () => {
    expect(garnishDefaultGrams('salt', 'to taste', W)).toBeNull();
    expect(garnishDefaultGrams('salt to taste', null, W)).toBeNull();
    expect(garnishDefaultGrams('lemon zest', 'to taste', W)).toBeNull();
  });
});

describe('applyGarnishDefaultQuantity (#1384)', () => {
  test('marks the default as assumed and preserves the original notes', () => {
    const result = applyGarnishDefaultQuantity(
      {
        name: 'white writing icing',
        quantity: null,
        unit: null,
        notes: 'for decoration',
      },
      W,
    );
    expect(result.quantity).toBe(5);
    expect(result.unit).toBe('g');
    expect(result.notes).toBe(
      `for decoration; ${ASSUMED_GARNISH_QUANTITY_NOTE}`,
    );
  });

  test('sets the assumed note when the line had no notes', () => {
    const result = applyGarnishDefaultQuantity(
      {
        name: 'lemon zest',
        quantity: null,
        unit: null,
        notes: null,
      },
      W,
    );
    expect(result).toMatchObject({
      quantity: 2,
      unit: 'g',
      notes: ASSUMED_GARNISH_QUANTITY_NOTE,
    });
  });

  test('leaves a stated quantity and non-garnish lines unchanged', () => {
    const stated = {
      name: 'lemon zest',
      quantity: 1,
      unit: 'tbsp',
      notes: null,
    };
    expect(applyGarnishDefaultQuantity(stated, W)).toEqual(stated);
    const substantive = {
      name: 'flour',
      quantity: null,
      unit: null,
      notes: null,
    };
    expect(applyGarnishDefaultQuantity(substantive, W)).toEqual(substantive);
  });

  test('does not default heading or component rows', () => {
    expect(
      garnishDefaultForIngredient(
        {
          name: 'lemon zest',
          quantity: null,
          notes: 'for decoration',
          kind: 'heading',
        },
        W,
      ),
    ).toBeNull();
    expect(
      garnishDefaultForIngredient(
        {
          name: 'lemon zest',
          quantity: null,
          notes: 'for decoration',
          kind: 'recipe',
        },
        W,
      ),
    ).toBeNull();
  });
});
