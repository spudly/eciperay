import type {RecipeListSort, RecipeListSortDir} from '@eciperay/types';
import {useState} from 'react';


/**
 * The raw, serializable values of the recipe-list filter fields — the shape
 * hosts persist across navigation (e.g. in router location state, #468) and
 * pass back as `initialValues` to restore a list's filters exactly as the user
 * left them.
 */
export type RecipeListFilterValues = {
  search: string;
  ingredient: string;
  minCalories: string;
  maxCalories: string;
  minSatiety: string;
  maxSatiety: string;
  sort: RecipeListSort;
  sortDir: RecipeListSortDir;
};

const SORT_VALUES: ReadonlySet<RecipeListSort> = new Set([
  'newest',
  'rating',
  'satiety',
  'calories',
  // The A–Z browse mode's sort (#794 tranche 3): persisted filter
  // state carrying it must survive the location-state round trip.
  'title',
]);

const SORT_DIR_VALUES: ReadonlySet<RecipeListSortDir> = new Set(['asc', 'desc']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Defensively extract filter values from an untrusted carrier (router location
 * state written by an earlier visit, a shared link, or another page): only
 * fields with the right shape survive — strings for the text fields, members of
 * the known enums for the selects — and anything else falls back to the field's
 * default by omission. Returns undefined when the carrier holds no usable
 * filter object at all, so callers can tell "no saved filters" apart from
 * "saved filters that happen to equal the defaults".
 */
const parseStringFilterFields = (
  raw: Record<string, unknown>,
  values: Partial<RecipeListFilterValues>,
) => {
  const stringFields = [
    'search',
    'ingredient',
    'minCalories',
    'maxCalories',
    'minSatiety',
    'maxSatiety',
  ] as const;
  for (const field of stringFields) {
    if (typeof raw[field] === 'string') {
      values[field] = raw[field];
    }
  }
};

const parseSortFilterFields = (
  raw: Record<string, unknown>,
  values: Partial<RecipeListFilterValues>,
) => {
  if (
    typeof raw['sort'] === 'string' &&
    SORT_VALUES.has(raw['sort'] as RecipeListSort)
  ) {
    values.sort = raw['sort'] as RecipeListSort;
  }
  if (
    typeof raw['sortDir'] === 'string' &&
    SORT_DIR_VALUES.has(raw['sortDir'] as RecipeListSortDir)
  ) {
    values.sortDir = raw['sortDir'] as RecipeListSortDir;
  }
};

export const parseRecipeListFilterValues = (
  carrier: unknown,
): Partial<RecipeListFilterValues> | undefined => {
  if (!isRecord(carrier) || !isRecord(carrier['recipeListFilters'])) {
    return undefined;
  }
  const raw = carrier['recipeListFilters'];
  const values: Partial<RecipeListFilterValues> = {};
  parseStringFilterFields(raw, values);
  parseSortFilterFields(raw, values);
  return values;
};

export type FilterFieldState = {
  search: string;
  setSearch: (value: string) => void;
  ingredient: string;
  setIngredient: (value: string) => void;
  minCalories: string;
  setMinCalories: (value: string) => void;
  maxCalories: string;
  setMaxCalories: (value: string) => void;
  minSatiety: string;
  setMinSatiety: (value: string) => void;
  maxSatiety: string;
  setMaxSatiety: (value: string) => void;
  sort: RecipeListSort;
  setSort: (value: RecipeListSort) => void;
  sortDir: RecipeListSortDir;
  setSortDir: (value: RecipeListSortDir) => void;
};

const useTextFilterFields = (
  initialValues?: Partial<RecipeListFilterValues>,
) => {
  const [search, setSearch] = useState(initialValues?.search ?? '');
  const [ingredient, setIngredient] = useState(initialValues?.ingredient ?? '');
  const [minCalories, setMinCalories] = useState(
    initialValues?.minCalories ?? '',
  );
  const [maxCalories, setMaxCalories] = useState(
    initialValues?.maxCalories ?? '',
  );
  return {
    search,
    setSearch,
    ingredient,
    setIngredient,
    minCalories,
    setMinCalories,
    maxCalories,
    setMaxCalories,
  };
};

const useRangeAndSortFilterFields = (
  defaultSort: RecipeListSort,
  initialValues?: Partial<RecipeListFilterValues>,
) => {
  const [minSatiety, setMinSatiety] = useState(initialValues?.minSatiety ?? '');
  const [maxSatiety, setMaxSatiety] = useState(initialValues?.maxSatiety ?? '');
  const [sort, setSort] = useState<RecipeListSort>(
    initialValues?.sort ?? defaultSort,
  );
  const [sortDir, setSortDir] = useState<RecipeListSortDir>(
    initialValues?.sortDir ?? 'desc',
  );
  return {
    minSatiety,
    setMinSatiety,
    maxSatiety,
    setMaxSatiety,
    sort,
    setSort,
    sortDir,
    setSortDir,
  };
};

/** State bag for list filter form fields. */
export const useFilterFieldState = (
  defaultSort: RecipeListSort,
  initialValues?: Partial<RecipeListFilterValues>,
): FilterFieldState => {
  const textFields = useTextFilterFields(initialValues);
  const rangeAndSortFields = useRangeAndSortFilterFields(
    defaultSort,
    initialValues,
  );
  return {...textFields, ...rangeAndSortFields};
};
