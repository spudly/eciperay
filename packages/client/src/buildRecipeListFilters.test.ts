import {buildRecipeListFilters} from './buildRecipeListFilters.js';
import type {FilterFieldState} from './useFilterFieldState.js';

const inertSetter = () => {
  // Inert default; tests override the setters they exercise.
};

const fields = (
  overrides: Partial<FilterFieldState> = {},
): FilterFieldState => ({
  search: '',
  setSearch: inertSetter,
  ingredient: '',
  setIngredient: inertSetter,
  minCalories: '',
  setMinCalories: inertSetter,
  maxCalories: '',
  setMaxCalories: inertSetter,
  minSatiety: '',
  setMinSatiety: inertSetter,
  maxSatiety: '',
  setMaxSatiety: inertSetter,
  sort: 'newest',
  setSort: inertSetter,
  sortDir: 'desc',
  setSortDir: inertSetter,
  ...overrides,
});

describe('buildRecipeListFilters', () => {
  test('builds filters from field state and deferred text', () => {
    expect(
      buildRecipeListFilters(
        fields({
          minCalories: '100',
          maxCalories: '500',
          minSatiety: '40',
          maxSatiety: '90',
          sort: 'satiety',
          sortDir: 'asc',
        }),
        'pasta',
        'chicken',
      ),
    ).toEqual({
      search: 'pasta',
      ingredient: 'chicken',
      minCalories: 100,
      maxCalories: 500,
      minSatiety: 40,
      maxSatiety: 90,
      sort: 'satiety',
      sortDir: 'asc',
    });
  });

  test('skips invalid numbers', () => {
    expect(
      buildRecipeListFilters(
        fields({minCalories: '  ', maxSatiety: 'x'}),
        '',
        '',
      ),
    ).toEqual({
      minCalories: undefined,
      maxCalories: undefined,
      minSatiety: undefined,
      maxSatiety: undefined,
      sort: 'newest',
      sortDir: 'desc',
    });
  });

  test('searches with the default sort use relevance (#921)', () => {
    expect(buildRecipeListFilters(fields(), 'creami', '').sort).toBe(
      'relevance',
    );
  });

  test('a sort the user picked still wins while searching (#921)', () => {
    expect(
      buildRecipeListFilters(fields({sort: 'rating'}), 'creami', '').sort,
    ).toBe('rating');
  });

  test('no search keeps the default newest sort (#921)', () => {
    expect(buildRecipeListFilters(fields(), '', '').sort).toBe('newest');
  });
});
