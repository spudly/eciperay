import {formatTotalTimeLabel, recipeCategoryLabel} from './recipeSeoParts.js';

describe('recipeCategoryLabel (#779 coverage)', () => {
  test('returns the first category tag in its stored display form', () => {
    expect(
      recipeCategoryLabel([{name: 'Italian'}, {name: 'Dinner'}]),
    ).toBe('Dinner');
    expect(recipeCategoryLabel([{name: 'Side Dish'}])).toBe('Side Dish');
  });

  test('trims tag names and matches case-insensitively', () => {
    expect(recipeCategoryLabel([{name: '  dessert  '}])).toBe('dessert');
    expect(recipeCategoryLabel([{name: 'BREAKFAST'}])).toBe('BREAKFAST');
  });

  test('skips non-category tags and returns undefined when none match', () => {
    expect(
      recipeCategoryLabel([{name: 'Italian'}, {name: 'Mexican'}]),
    ).toBeUndefined();
    expect(recipeCategoryLabel([{name: 'weeknight'}])).toBeUndefined();
    expect(recipeCategoryLabel([])).toBeUndefined();
  });
});

describe('formatTotalTimeLabel (#779 coverage)', () => {
  test('returns undefined when neither time is recorded or the total is zero', () => {
    expect(formatTotalTimeLabel()).toBeUndefined();
    expect(formatTotalTimeLabel(null, null)).toBeUndefined();
    expect(formatTotalTimeLabel(0, 0)).toBeUndefined();
    expect(formatTotalTimeLabel(null, 0)).toBeUndefined();
  });

  test('formats a sub-hour total as minutes', () => {
    expect(formatTotalTimeLabel(10, 20)).toBe('30 min');
    expect(formatTotalTimeLabel(45, null)).toBe('45 min');
    expect(formatTotalTimeLabel(undefined, 15)).toBe('15 min');
  });

  test('formats whole hours without a minute remainder', () => {
    expect(formatTotalTimeLabel(30, 30)).toBe('1 h');
    expect(formatTotalTimeLabel(120, null)).toBe('2 h');
  });

  test('uses a stored total when one is recorded (#899)', () => {
    expect(formatTotalTimeLabel(null, null, 75)).toBe('1 h 15 min');
    expect(formatTotalTimeLabel(10, 20, 90)).toBe('1 h 30 min');
    expect(formatTotalTimeLabel(null, null, 0)).toBeUndefined();
  });

  test('formats hours with a minute remainder', () => {
    expect(formatTotalTimeLabel(45, 30)).toBe('1 h 15 min');
    expect(formatTotalTimeLabel(null, 125)).toBe('2 h 5 min');
  });
});
