import {
  applyGarnishDefaultQuantity,
  ASSUMED_GARNISH_QUANTITY_NOTE,
  garnishDefaultForIngredient,
  garnishDefaultGrams,
} from './garnishDefaults.js';

describe('garnishDefaultGrams (#1384)', () => {
  test('assigns the zest default (~1 tsp / ~2 g)', () => {
    expect(garnishDefaultGrams('lemon zest', 'for decoration')).toBe(2);
    expect(garnishDefaultGrams('orange zest', null)).toBe(2);
  });

  test('assigns the icing drizzle default (~5 g)', () => {
    expect(garnishDefaultGrams('white writing icing', 'for decoration')).toBe(
      5,
    );
    expect(garnishDefaultGrams('chocolate frosting', null)).toBe(5);
  });

  test('assigns the sprinkle and citrus slice defaults', () => {
    expect(garnishDefaultGrams('rainbow sprinkles', null)).toBe(2);
    expect(garnishDefaultGrams('lemon slice', null)).toBe(7);
    expect(garnishDefaultGrams('lime wedge', 'for garnish')).toBe(7);
  });

  test('assigns a generic small default when notes say garnish/decoration', () => {
    expect(garnishDefaultGrams('parsley', 'for garnish')).toBe(2);
    expect(garnishDefaultGrams('mint leaves', 'for decoration')).toBe(2);
  });

  test('leaves substantive quantity-less ingredients alone', () => {
    expect(garnishDefaultGrams('flour', null)).toBeNull();
    expect(garnishDefaultGrams('chicken breast', null)).toBeNull();
    expect(garnishDefaultGrams('parsley', null)).toBeNull();
    expect(garnishDefaultGrams('broth', 'homemade')).toBeNull();
  });

  test('never defaults a to-taste line', () => {
    expect(garnishDefaultGrams('salt', 'to taste')).toBeNull();
    expect(garnishDefaultGrams('salt to taste', null)).toBeNull();
    expect(garnishDefaultGrams('lemon zest', 'to taste')).toBeNull();
  });
});

describe('applyGarnishDefaultQuantity (#1384)', () => {
  test('marks the default as assumed and preserves the original notes', () => {
    const result = applyGarnishDefaultQuantity({
      name: 'white writing icing',
      quantity: null,
      unit: null,
      notes: 'for decoration',
    });
    expect(result.quantity).toBe(5);
    expect(result.unit).toBe('g');
    expect(result.notes).toBe(
      `for decoration; ${ASSUMED_GARNISH_QUANTITY_NOTE}`,
    );
  });

  test('sets the assumed note when the line had no notes', () => {
    const result = applyGarnishDefaultQuantity({
      name: 'lemon zest',
      quantity: null,
      unit: null,
      notes: null,
    });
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
    expect(applyGarnishDefaultQuantity(stated)).toEqual(stated);
    const substantive = {
      name: 'flour',
      quantity: null,
      unit: null,
      notes: null,
    };
    expect(applyGarnishDefaultQuantity(substantive)).toEqual(substantive);
  });

  test('does not default heading or component rows', () => {
    expect(
      garnishDefaultForIngredient({
        name: 'lemon zest',
        quantity: null,
        notes: 'for decoration',
        kind: 'heading',
      }),
    ).toBeNull();
    expect(
      garnishDefaultForIngredient({
        name: 'lemon zest',
        quantity: null,
        notes: 'for decoration',
        kind: 'recipe',
      }),
    ).toBeNull();
  });
});
