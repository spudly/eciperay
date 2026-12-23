import type {ReferenceWeights} from './referenceWeights.js';
import {resolveIngredientGrams, unitToGrams} from './unitToGrams.js';

// Mirror of the DB seed (migration 045) for the entries these tests
// exercise: in production the store is loaded from
// count_item_reference_weights, never from code (#1382).
const W: ReferenceWeights = {
  count: {egg: 50},
  whole: {
    apple: {defaultGrams: 182, sizes: {small: 149, medium: 182, large: 223}},
    avocado: {defaultGrams: 150, sizes: {small: 130, medium: 150, large: 200}},
    banana: {defaultGrams: 118, sizes: {small: 101, medium: 118, large: 136}},
    blueberry: {defaultGrams: 1.5},
    cookie: {defaultGrams: 11},
    'golden oreo': {defaultGrams: 11},
    lemon: {defaultGrams: 58, sizes: {medium: 58, large: 84}},
    lime: {defaultGrams: 67},
    onion: {defaultGrams: 110, sizes: {small: 70, medium: 110, large: 150}},
    oreo: {defaultGrams: 11},
    orange: {defaultGrams: 140, sizes: {small: 96, medium: 140, large: 184}},
    potato: {defaultGrams: 173, sizes: {small: 148, medium: 173, large: 299}},
    'sandwich cookie': {defaultGrams: 11},
    strawberry: {defaultGrams: 12, sizes: {medium: 12, large: 18}},
    'sweet potato': {defaultGrams: 130, sizes: {medium: 130, large: 180}},
    tomato: {defaultGrams: 123, sizes: {small: 91, medium: 123, large: 182}},
  },
  part: {'lemon slice': 7},
  garnish: {zest: 2, icing: 5, sprinkles: 2, 'citrus slice': 7, garnish: 2},
};
const withW = (
  quantity: number | null,
  unit: string | null,
  name?: string | null,
  portions?: Parameters<typeof unitToGrams>[3],
) => unitToGrams(quantity, unit, name, portions, false, W);

describe('unitToGrams', () => {
  test('converts weight units exactly', () => {
    expect(unitToGrams(100, 'g')).toBe(100);
    expect(unitToGrams(1, 'kg')).toBe(1000);
    expect(unitToGrams(2, 'Grams')).toBe(2);
    expect(unitToGrams(1, 'lb')).toBeCloseTo(453.59237);
    expect(unitToGrams(4, 'oz')).toBeCloseTo(113.3980925);
  });

  test('converts volume units with the water-density fallback', () => {
    expect(unitToGrams(1, 'cup')).toBe(240);
    expect(unitToGrams(2, 'cups')).toBe(480);
    expect(unitToGrams(1, 'tbsp')).toBe(15);
    expect(unitToGrams(3, 'tsp')).toBe(15);
    expect(unitToGrams(250, 'ml')).toBe(250);
    expect(unitToGrams(1, 'l')).toBe(1000);
  });

  test('counts a standard large egg at 50 g for count lines (#1276)', () => {
    expect(withW(1, null, 'Egg')).toBe(50);
    expect(withW(2, 'eggs', 'Eggs')).toBe(100);
    expect(withW(1, null, 'Broth')).toBeNull();
    // Without the DB store loaded, no weight is invented.
    expect(unitToGrams(1, null, 'Egg')).toBeNull();
  });

  test('counts whole fruits and vegetables from the backstop (#1354)', () => {
    // The blender-cake lines: a qualified name, and a bare fruit name.
    expect(withW(1, null, 'whole Navel orange')).toBe(140);
    expect(withW(1.5, null, 'Navel orange')).toBe(210);
    expect(withW(0.5, null, 'orange')).toBe(70);
    expect(withW(1, 'whole', 'Navel orange')).toBe(140);
    expect(withW(2, null, 'bananas')).toBe(236);
    expect(withW(1, null, 'Hass avocado')).toBe(150);
    expect(withW(1, null, 'lemon')).toBe(58);
    expect(withW(1, null, 'lime')).toBe(67);
    expect(withW(1, null, 'yellow onion')).toBe(110);
    // Plural spellings singularize onto the same entries.
    expect(withW(3, null, 'strawberries')).toBe(36);
    expect(withW(2, null, 'tomatoes')).toBe(246);
    expect(withW(1, null, 'potatoes')).toBe(173);
  });

  test('size qualifiers select the matching reference portion (#1354)', () => {
    expect(withW(1, null, 'large orange')).toBe(184);
    expect(withW(1, null, 'small orange')).toBe(96);
    expect(withW(1, null, 'medium orange')).toBe(140);
    expect(withW(1, null, 'large onion')).toBe(150);
    expect(withW(2, null, 'large apples')).toBe(446);
    // The longest phrase wins: a sweet potato is not a potato.
    expect(withW(1, null, 'sweet potato')).toBe(130);
    expect(withW(1, null, 'large sweet potato')).toBe(180);
  });

  test('a part unit is not priced as a whole fruit (#1354)', () => {
    expect(withW(1, 'slice', 'orange')).toBeNull();
    expect(withW(1, 'wedge', 'orange')).toBeNull();
    expect(withW(2, 'oranges', 'orange')).toBe(280);
  });

  test('a whole item with no backstop entry still returns null (#1354)', () => {
    expect(withW(1, null, 'dragon fruit')).toBeNull();
    expect(withW(1, 'whole', 'starfruit')).toBeNull();
    expect(withW(1, null, 'Broth')).toBeNull();
  });

  test('counts blueberries and sandwich cookies from the DB store (#1382)', () => {
    expect(withW(3, null, 'blueberries')).toBe(4.5);
    expect(withW(1, null, 'blueberry')).toBe(1.5);
    expect(withW(1.5, null, 'Golden Oreos')).toBe(16.5);
    expect(withW(1, null, 'Oreo')).toBe(11);
    expect(withW(2, null, 'sandwich cookies')).toBe(22);
    expect(withW(1, null, 'cookie')).toBe(11);
    expect(withW(2, null, 'cookies')).toBe(22);
    expect(withW(1, 'slice')).toBeNull();
    expect(withW(1, 'slice', 'whole')).toBeNull();
  });

  test('counts a lemon slice as a part item, not a whole lemon (#1382)', () => {
    expect(withW(1, null, 'lemon slice')).toBe(7);
    expect(withW(1, 'slice', 'lemon')).toBe(7);
    expect(withW(2, 'slices', 'lemon slices')).toBe(14);
    expect(withW(1, null, 'lemon')).toBe(58);
    expect(withW(1, 'slice', 'orange')).toBeNull();
  });

  test('source portions win over the #1382 DB weights', () => {
    expect(
      withW(3, null, 'blueberries', [{label: '1 blueberry', grams: 2}]),
    ).toBe(6);
    expect(withW(1, 'slice', 'lemon', [{label: '1 slice', grams: 9}])).toBe(9);
  });

  test('a protein-powder scoop resolves only via a source portion (#1383 scope)', () => {
    expect(withW(1, 'scoop', 'protein powder')).toBeNull();
    expect(
      withW(2, 'scoops', 'protein powder', [{label: '1 scoop', grams: 30}]),
    ).toBe(60);
  });

  test('returns null for count units, missing data, and bad quantities', () => {
    expect(unitToGrams(3, 'cloves')).toBeNull();
    expect(unitToGrams(1, 'piece')).toBeNull();
    expect(unitToGrams(2, null)).toBeNull();
    expect(unitToGrams(null, 'g')).toBeNull();
    expect(unitToGrams(0, 'g')).toBeNull();
    expect(unitToGrams(-1, 'g')).toBeNull();
  });
});

describe('unitToGrams with source portions (#1279)', () => {
  test('resolves slices from the matched branded entry portion (Sola bread case)', () => {
    expect(
      unitToGrams(2, 'slices', 'Sola bread', [{label: '1 slice', grams: 28}]),
    ).toBe(56);
    expect(
      unitToGrams(2, 'slice', 'Sola bread', [
        {label: '1 slice (28 g)', grams: 28},
      ]),
    ).toBe(56);
  });

  test('resolves garlic cloves from USDA portion data', () => {
    expect(
      unitToGrams(3, 'cloves', 'Garlic', [
        {label: '1 clove', grams: 3},
        {label: '1 tsp', grams: 2.8},
      ]),
    ).toBe(9);
  });

  test('comma-qualified labels match their head word', () => {
    expect(
      unitToGrams(2, 'slices', 'Bread', [{label: 'slice, large', grams: 32}]),
    ).toBe(64);
  });

  test('a unit-less line uses the portion named for the ingredient', () => {
    expect(
      unitToGrams(2, null, 'Egg', [{label: '1 egg', grams: 50}]),
    ).toBe(100);
  });

  test('source portions win over the whole-fruit backstop (#1354)', () => {
    expect(
      withW(1, null, 'Navel orange', [
        {label: '1 orange', grams: 131},
      ]),
    ).toBe(131);
  });

  test('source portions win over the egg backstop', () => {
    expect(
      withW(1, null, 'Egg', [{label: '1 egg', grams: 44}]),
    ).toBe(44);
  });

  test('skips portions without a usable gram weight', () => {
    expect(
      unitToGrams(2, 'slices', 'Bread', [
        {label: '1 slice', grams: 0},
        {label: '1 slice', grams: Number.NaN},
        {label: '1 slice', grams: 30},
      ]),
    ).toBe(60);
  });

  test('still returns null when no portion matches the unit', () => {
    expect(
      unitToGrams(3, 'cloves', 'Garlic', [{label: '1 head', grams: 50}]),
    ).toBeNull();
    expect(unitToGrams(3, 'cloves', 'Garlic', [])).toBeNull();
  });

  test('resolveIngredientGrams flags AI-estimated portions', () => {
    expect(
      resolveIngredientGrams(2, 'slices', 'Bread', [{label: '1 slice', grams: 25}], true),
    ).toEqual({grams: 50, usedAiPortion: true});
    expect(
      resolveIngredientGrams(2, 'slices', 'Bread', [{label: '1 slice', grams: 25}], false),
    ).toEqual({grams: 50, usedAiPortion: false});
    expect(
      resolveIngredientGrams(100, 'g', 'Bread', [{label: '1 slice', grams: 25}], true),
    ).toEqual({grams: 100, usedAiPortion: false});
  });
});

describe('resolveIngredientGrams portion-label edges (#1285 tranche 7)', () => {
  test('a portion label that is only a parenthetical carries no unit key and is skipped', () => {
    expect(
      resolveIngredientGrams(2, 'slices', 'Bread', [
        {label: '(large)', grams: 10},
        {label: '1 slice', grams: 25},
      ]),
    ).toEqual({grams: 50, usedAiPortion: false});
  });

  test('a unit-less line whose sole portion has no grams resolves to null', () => {
    const portion = {label: '1 wedge'} as unknown as {
      label: string;
      grams: number;
    };
    expect(
      resolveIngredientGrams(1, null, 'Melon', [portion]),
    ).toEqual({grams: null, usedAiPortion: false});
  });
});
