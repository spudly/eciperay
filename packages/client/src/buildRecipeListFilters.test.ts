import {buildRecipeListFilters} from './buildRecipeListFilters.js';
import type {FilterFieldState} from './useFilterFieldState.js';

const fields = (
  overrides: Partial<FilterFieldState> = {},
): FilterFieldState => ({
  search: '',
  setSearch: () => {
    void 0;
  },
  ingredient: '',
  setIngredient: () => {
    void 0;
  },
  minCalories: '',
  setMinCalories: () => {
    void 0;
  },
  maxCalories: '',
  setMaxCalories: () => {
    void 0;
  },
  minSatiety: '',
  setMinSatiety: () => {
    void 0;
  },
  maxSatiety: '',
  setMaxSatiety: () => {
    void 0;
  },
  sort: 'newest',
  setSort: () => {
    void 0;
  },
  sortDir: 'desc',
  setSortDir: () => {
    void 0;
  },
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
});
