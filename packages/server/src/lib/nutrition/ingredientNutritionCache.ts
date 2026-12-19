/**
 * Cache resolver for the #1051 per-ingredient nutrition chain
 * (tranche 3): the `ingredient_nutrition` table (migration 039) in
 * front of the USDA -> OFF lookup (ingredientNutritionLookup.ts),
 * plus the third tier and Stephen's self-upgrade rule.
 *
 * Resolution order for an ingredient name:
 *
 * 1. Cache hit with real-source provenance (USDA/OFF) -> returned
 *    as-is. Real values are never re-queried and never overwritten
 *    by an estimate.
 * 2. Cache hit with provenance `ai-estimate` -> SELF-UPGRADE: the
 *    ingredient is re-checked against USDA, then OFF, before the
 *    estimate is used. A confident real match replaces the estimate
 *    row IN PLACE (same row id; values, provenance, source_ref and
 *    dataset all upgrade together, so every recipe using the
 *    ingredient heals on its next refresh). On a miss the stored
 *    estimate is returned with its values untouched — the estimate
 *    is NEVER regenerated (values would jitter between views); only
 *    `last_checked_at` advances, per the migration-039 bookkeeping.
 * 3. No cache row -> run the lookup. A confident match is stored as
 *    a real-source row. When both sources miss (or only return
 *    below-threshold candidates), ONE AI estimate is generated and
 *    stored with provenance `ai-estimate` — 'unconfirmed' when
 *    candidates are pending for the DQ confirmation tranche, else
 *    'auto'. An unconfirmed candidate is never stored as real data
 *    (approved plan, open question 3a).
 */

import {query as defaultQuery} from '../../db/query.js';

import {
  estimateIngredientNutritionFromAi,
  estimateIngredientPortionsFromAi,
  toAiEstimateRow,
  type AiIngredientEstimator,
  type AiIngredientPortionEstimator,
} from './aiEstimate.js';
import {
  lookupIngredientNutrition,
  toIngredientNutritionRow,
  type IngredientNutritionLookupResult,
} from './ingredientNutritionLookup.js';
import {normalizeIngredientName} from './matching.js';
import {replaceNutritionCandidates} from './nutritionCandidates.js';
import type {
  IngredientNutritionProvenance,
  IngredientNutritionRow,
  UsdaDataset,
} from './types.js';

type QueryFn = typeof defaultQuery;

/** A stored `ingredient_nutrition` row, cache-row shape plus its id. */
export type StoredIngredientNutrition = IngredientNutritionRow & {
  id: string;
};

type IngredientNutritionDbRow = {
  id: string;
  normalized_name: string;
  display_name: string;
  calories_kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fiber_g: number | null;
  fat_g: number | null;
  sodium_mg: number | null;
  sugar_g: number | null;
  provenance: IngredientNutritionProvenance;
  source_ref: string | null;
  source_dataset: UsdaDataset | null;
  source_brand: string | null;
  match_status: 'auto' | 'confirmed' | 'unconfirmed';
  matched_name: string | null;
  portions: unknown;
  portions_ai_estimate: boolean | null;
  last_checked_at: string | Date | null;
};

const ROW_COLUMNS = `
  id, normalized_name, display_name, calories_kcal, protein_g, carbs_g,
  fiber_g, fat_g, sodium_mg, sugar_g, provenance, source_ref,
  source_dataset, source_brand, match_status, matched_name, last_checked_at,
  portions, portions_ai_estimate
`;

const SELECT_INGREDIENT_NUTRITION_SQL = `
  select ${ROW_COLUMNS}
  from ingredient_nutrition
  where normalized_name = $1
`;

const INSERT_INGREDIENT_NUTRITION_SQL = `
  insert into ingredient_nutrition (
    normalized_name, display_name, calories_kcal, protein_g, carbs_g,
    fiber_g, fat_g, sodium_mg, sugar_g, provenance, source_ref,
    source_dataset, source_brand, match_status, matched_name, last_checked_at,
    portions, portions_ai_estimate
  ) values (
    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
    $17, $18
  )
  on conflict (normalized_name) do nothing
  returning ${ROW_COLUMNS}
`;

/** In-place self-upgrade: every value/provenance field moves together. */
const UPGRADE_INGREDIENT_NUTRITION_SQL = `
  update ingredient_nutrition
  set display_name = $2, calories_kcal = $3, protein_g = $4, carbs_g = $5,
      fiber_g = $6, fat_g = $7, sodium_mg = $8, sugar_g = $9,
      provenance = $10, source_ref = $11, source_dataset = $12,
      source_brand = $13, match_status = $14, matched_name = $15,
      last_checked_at = $16, portions = $17, portions_ai_estimate = $18,
      updated_at = now()
  where id = $1
  returning ${ROW_COLUMNS}
`;

/** Re-check miss: bookkeeping only — the stored estimate is untouched. */
const TOUCH_INGREDIENT_NUTRITION_SQL = `
  update ingredient_nutrition
  set last_checked_at = $2
  where id = $1
`;

const parsePortions = (value: unknown): StoredIngredientNutrition['portions'] => {
  const list: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter(
    (portion): portion is {label: string; grams: number} =>
      typeof portion === 'object' &&
      portion !== null &&
      typeof (portion as {label?: unknown}).label === 'string' &&
      typeof (portion as {grams?: unknown}).grams === 'number',
  );
};

const mapDbRow = (row: IngredientNutritionDbRow): StoredIngredientNutrition => ({
  id: row.id,
  normalizedName: row.normalized_name,
  displayName: row.display_name,
  caloriesKcal: row.calories_kcal,
  proteinG: row.protein_g,
  carbsG: row.carbs_g,
  fiberG: row.fiber_g,
  fatG: row.fat_g,
  sodiumMg: row.sodium_mg,
  sugarG: row.sugar_g,
  provenance: row.provenance,
  sourceRef: row.source_ref,
  sourceDataset: row.source_dataset,
  sourceBrand: row.source_brand,
  matchStatus: row.match_status,
  matchedName: row.matched_name,
  portions: parsePortions(row.portions),
  portionsAreAiEstimate: row.portions_ai_estimate === true,
  lastCheckedAt:
    row.last_checked_at instanceof Date
      ? row.last_checked_at.toISOString()
      : (row.last_checked_at ?? ''),
});

const rowParams = (row: IngredientNutritionRow): unknown[] => [
  row.normalizedName,
  row.displayName,
  row.caloriesKcal,
  row.proteinG,
  row.carbsG,
  row.fiberG,
  row.fatG,
  row.sodiumMg,
  row.sugarG,
  row.provenance,
  row.sourceRef,
  row.sourceDataset,
  row.sourceBrand,
  row.matchStatus,
  row.matchedName,
  row.lastCheckedAt,
  /* c8 ignore next -- every row constructor (toIngredientNutritionRow, toAiEstimateRow, parsePortions) sets portions to an array */
  JSON.stringify(row.portions ?? []),
  row.portionsAreAiEstimate === true,
];

export type IngredientNutritionCacheDeps = {
  /** Injectable for tests; defaults to the real USDA -> OFF lookup. */
  lookup?: (name: string) => Promise<IngredientNutritionLookupResult>;
  /** Injectable for tests; defaults to the real AI estimator. */
  estimateAi?: AiIngredientEstimator;
  /** Injectable for tests; defaults to the real AI portion estimator. */
  estimatePortionsAi?: AiIngredientPortionEstimator;
  now?: () => Date;
};

export type ResolvedIngredientNutrition = {
  row: StoredIngredientNutrition;
  /**
   * How the row was resolved: 'cache' (stored row used as-is),
   * 'lookup' (fresh real-source match stored), 'ai-estimate' (fresh
   * estimate stored), or 'upgraded' (a stored estimate replaced in
   * place by a real-source match via the self-upgrade re-check).
   */
  origin: 'cache' | 'lookup' | 'ai-estimate' | 'upgraded';
  sourceErrors: string[];
};

const insertRow = async (
  queryFn: QueryFn,
  row: IngredientNutritionRow,
): Promise<StoredIngredientNutrition> => {
  const inserted = await queryFn<IngredientNutritionDbRow>(
    INSERT_INGREDIENT_NUTRITION_SQL,
    rowParams(row),
  );
  const stored = inserted.rows[0];
  if (stored) {
    return mapDbRow(stored);
  }
  // Lost a concurrent-insert race on the unique normalized name:
  // the winning row is the cache row for this ingredient.
  const existing = await queryFn<IngredientNutritionDbRow>(
    SELECT_INGREDIENT_NUTRITION_SQL,
    [row.normalizedName],
  );
  const winner = existing.rows[0];
  if (!winner) {
    throw new Error(
      `ingredient_nutrition insert returned no row for "${row.normalizedName}"`,
    );
  }
  return mapDbRow(winner);
};

export const resolveIngredientNutrition = async (
  name: string,
  queryFn: QueryFn = defaultQuery,
  deps: IngredientNutritionCacheDeps = {},
): Promise<ResolvedIngredientNutrition> => {
  const lookup = deps.lookup ?? ((n: string) => lookupIngredientNutrition(n));
  const estimateAi = deps.estimateAi ?? estimateIngredientNutritionFromAi;
  const estimatePortionsAi =
    deps.estimatePortionsAi ?? estimateIngredientPortionsFromAi;
  const now = deps.now ?? (() => new Date());

  // #1279 tier 4: a row about to be stored whose source entry gave
  // no usable portions gets ONE AI portion estimate, stored and
  // flagged on the row. A failure here never fails the resolution —
  // the row stores without portions and count lines stay partial.
  const withPortionFallback = async (
    row: IngredientNutritionRow,
    ingredientName: string,
  ): Promise<IngredientNutritionRow> => {
    if ((row.portions ?? []).length > 0) {
      return row;
    }
    try {
      const portions = await estimatePortionsAi(ingredientName);
      if (portions.length === 0) {
        return row;
      }
      return {...row, portions, portionsAreAiEstimate: true};
    } catch {
      return row;
    }
  };
  const normalizedName = normalizeIngredientName(name);

  const found = await queryFn<IngredientNutritionDbRow>(
    SELECT_INGREDIENT_NUTRITION_SQL,
    [normalizedName],
  );
  const storedRow = found.rows[0];
  const stored = storedRow ? mapDbRow(storedRow) : null;

  if (stored && stored.provenance !== 'ai-estimate') {
    // Real-source values are final: never re-queried, never replaced.
    return {row: stored, origin: 'cache', sourceErrors: []};
  }

  // Both remaining paths consult the real sources first: a fresh
  // resolution (no stored row) and the self-upgrade re-check of a
  // stored estimate follow the identical USDA -> OFF chain.
  const result = await lookup(name);

  if (result.kind === 'matched') {
    const candidateRow = await withPortionFallback(
      toIngredientNutritionRow(
        result.candidate,
        result.normalizedName,
        'auto',
        now(),
      ),
      name,
    );
    if (stored) {
      const upgraded = await queryFn<IngredientNutritionDbRow>(
        UPGRADE_INGREDIENT_NUTRITION_SQL,
        [stored.id, ...rowParams(candidateRow).slice(1)],
      );
      const upgradedRow = upgraded.rows[0];
      if (!upgradedRow) {
        throw new Error(
          `ingredient_nutrition upgrade returned no row for "${stored.normalizedName}"`,
        );
      }
      return {
        row: mapDbRow(upgradedRow),
        origin: 'upgraded',
        sourceErrors: result.sourceErrors,
      };
    }
    const inserted = await insertRow(queryFn, candidateRow);
    return {row: inserted, origin: 'lookup', sourceErrors: result.sourceErrors};
  }

  if (stored) {
    // Self-upgrade re-check missed: the stored estimate stands,
    // byte-identical in every value and its provenance. The AI
    // estimator is NOT called again — only the check is recorded.
    await queryFn(TOUCH_INGREDIENT_NUTRITION_SQL, [
      stored.id,
      now().toISOString(),
    ]);
    // Refresh the pending DQ confirmation proposals with this
    // re-check's below-threshold candidates — unless a user already
    // rejected a proposed set for this row (match_status moved off
    // 'unconfirmed' by the rejection), in which case the settled
    // estimate is not re-proposed.
    if (result.kind === 'unconfirmed' && stored.matchStatus === 'unconfirmed') {
      await replaceNutritionCandidates(stored.id, result.candidates, queryFn);
    }
    return {row: stored, origin: 'cache', sourceErrors: result.sourceErrors};
  }

  // Both sources missed: generate the ONE stored AI estimate for
  // this ingredient. Below-threshold candidates keep the row
  // 'unconfirmed' for the DQ tranche; a clean miss is 'auto'.
  const values = await estimateAi(name);
  const estimateRow = await withPortionFallback(
    toAiEstimateRow(
      values,
      name,
      result.normalizedName,
      result.kind === 'unconfirmed' ? 'unconfirmed' : 'auto',
      now(),
    ),
    name,
  );
  const inserted = await insertRow(queryFn, estimateRow);
  // Persist the below-threshold candidates alongside the estimate so
  // the DQ matching-confirmation flow has a proposal to present —
  // they used to be discarded here, leaving nothing to confirm.
  if (result.kind === 'unconfirmed') {
    await replaceNutritionCandidates(inserted.id, result.candidates, queryFn);
  }
  return {
    row: inserted,
    origin: 'ai-estimate',
    sourceErrors: result.sourceErrors,
  };
};
