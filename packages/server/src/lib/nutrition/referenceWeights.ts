import {query as defaultQuery} from '../../db/query.js';

type QueryFn = typeof defaultQuery;

type ReferenceWeightSize = 'small' | 'medium' | 'large';

type ReferenceWeightEntry = {
  defaultGrams: number;
  sizes?: Partial<Record<ReferenceWeightSize, number>>;
};

/**
 * Count/whole-item reference weights loaded from the database
 * (#1382): the `count_item_reference_weights` table is the store,
 * seeded by migration 045 from the former code tables. Adding a
 * food's reference weight is a data operation on that table, never
 * a code change. Serving backstops (#1383, migration 046) live in
 * the same store under kind 'serving', keyed by "<name phrase>
 * <unit>" (e.g. "protein powder scoop"): a serving weight is seed
 * data, never a hardcoded gram value in code. Garnish default
 * quantities (#1384, migration 047) live in the same store under
 * kind 'garnish', keyed by garnish class ('zest', 'icing',
 * 'sprinkles', 'citrus slice', 'garnish'): a garnish default is
 * seed data, never a hardcoded gram value in code.
 */
export type ReferenceWeights = {
  count: Record<string, number>;
  whole: Record<string, ReferenceWeightEntry>;
  part: Record<string, number>;
  serving: Record<string, number>;
  garnish: Record<string, number>;
};

export const EMPTY_REFERENCE_WEIGHTS: ReferenceWeights = {
  count: {},
  whole: {},
  part: {},
  serving: {},
  garnish: {},
};

export type ReferenceWeightRow = {
  lookup_key?: unknown;
  lookupKey?: unknown;
  kind?: unknown;
  grams?: unknown;
  grams_small?: unknown;
  gramsSmall?: unknown;
  grams_medium?: unknown;
  gramsMedium?: unknown;
  grams_large?: unknown;
  gramsLarge?: unknown;
};

const asGrams = (value: unknown): number | null => {
  const num = typeof value === 'string' ? Number(value) : value;
  return typeof num === 'number' && Number.isFinite(num) && num > 0
    ? num
    : null;
};

/** Builds the in-memory store from DB rows (node-pg lowercases aliases). */
export const referenceWeightsFromRows = (
  rows: ReferenceWeightRow[],
): ReferenceWeights => {
  const weights: ReferenceWeights = {
    count: {},
    whole: {},
    part: {},
    serving: {},
    garnish: {},
  };
  for (const row of rows) {
    const keyRaw = row.lookup_key ?? row.lookupKey;
    const grams = asGrams(row.grams);
    if (typeof keyRaw !== 'string' || grams === null) {
      continue;
    }
    const key = keyRaw.trim().toLowerCase();
    if (!key) {
      continue;
    }
    if (row.kind === 'count') {
      weights.count[key] = grams;
    } else if (row.kind === 'serving') {
      weights.serving[key] = grams;
    } else if (row.kind === 'garnish') {
      weights.garnish[key] = grams;
    } else if (row.kind === 'part') {
      weights.part[key] = grams;
    } else if (row.kind === 'whole') {
      const sizes: Partial<Record<ReferenceWeightSize, number>> = {};
      const small = asGrams(row.grams_small ?? row.gramsSmall);
      const medium = asGrams(row.grams_medium ?? row.gramsMedium);
      const large = asGrams(row.grams_large ?? row.gramsLarge);
      if (small !== null) sizes.small = small;
      if (medium !== null) sizes.medium = medium;
      if (large !== null) sizes.large = large;
      weights.whole[key] = {
        defaultGrams: grams,
        ...(Object.keys(sizes).length > 0 ? {sizes} : {}),
      };
    }
  }
  return weights;
};

const LOAD_REFERENCE_WEIGHTS_SQL = `
  select lookup_key, kind, grams, grams_small, grams_medium, grams_large
  from count_item_reference_weights
`;

/** Loads the DB reference-weight store. Throws on a failed query. */
export const loadReferenceWeights = async (
  queryFn: QueryFn = defaultQuery,
): Promise<ReferenceWeights> => {
  const result = await queryFn(LOAD_REFERENCE_WEIGHTS_SQL);
  return referenceWeightsFromRows(
    (result?.rows ?? []) as ReferenceWeightRow[],
  );
};

/**
 * Loads the store, treating any failure (table not migrated yet in a
 * test double, driver quirk) as an empty store: count lines then
 * stay partial instead of failing the whole nutrition calculation.
 */
export const loadReferenceWeightsSafely = async (
  queryFn: QueryFn = defaultQuery,
): Promise<ReferenceWeights> => {
  try {
    return await loadReferenceWeights(queryFn);
  } catch {
    return EMPTY_REFERENCE_WEIGHTS;
  }
};

export const hasReferenceWeights = (weights: ReferenceWeights): boolean =>
  Object.keys(weights.count).length > 0 ||
  Object.keys(weights.whole).length > 0 ||
  Object.keys(weights.part).length > 0 ||
  Object.keys(weights.serving).length > 0 ||
  Object.keys(weights.garnish).length > 0;
