import {unitToGrams} from './unitToGrams.js';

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
    expect(unitToGrams(1, null, 'Egg')).toBe(50);
    expect(unitToGrams(2, 'eggs', 'Eggs')).toBe(100);
    expect(unitToGrams(1, null, 'Broth')).toBeNull();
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
