/**
 * Final AI-estimate fallback for per-ingredient nutrition (#1385).
 *
 * Every deterministic tier runs BEFORE this module: source portions,
 * serving-size/label matching, the DB reference-weight store
 * (#1382/#1383), and garnish defaults (#1384). A line that is still
 * unresolved at that point used to be excluded from the totals and
 * the recipe stayed 'partial' forever — Stephen's position
 * (2026-12-22): for nutrition to be useful it must include every
 * ingredient, worst case as a flagged AI estimate.
 *
 * This pass closes that gap, in order:
 *
 * 1. Missing core values: when the matched row lacks usable
 *    per-100g values (calories/protein/carbs/fat), ONE AI estimate
 *    fills the missing core fields and the row is persisted with
 *    `ai-estimate` provenance, so the stored values are honestly
 *    flagged and the self-upgrade re-check can replace them when a
 *    real source later matches. Nullable fields (fiber/sugar/
 *    sodium) are never filled — unknown stays unknown (#613).
 * 2. Missing grams: ONE AI portion estimate for the ingredient is
 *    persisted on its cache row (`portions_ai_estimate`), then the
 *    line re-resolves against those portions.
 * 3. Still missing grams (the estimated portions do not describe
 *    the line's unit): ONE AI weight estimate for the line's stated
 *    quantity is persisted as a portion for that unit, so later
 *    recipes reuse it instead of re-estimating.
 *
 * Estimates happen once per ingredient/unit and persist in the DB —
 * never hardcoded per-food weights in code, never re-estimated per
 * recipe. A line with no quantity at all (and no garnish default,
 * which runs earlier) cannot be estimated: it stays uncounted and
 * the recipe stays 'partial', per the issue's acceptance. Any AI or
 * persistence failure leaves the line unresolved rather than
 * failing the whole calculation.
 */

import {query as defaultQuery} from '../../db/query.js';

import {
  estimateIngredientNutritionFromAi,
  estimateIngredientPortionsFromAi,
  estimateIngredientWeightFromAi,
  type AiIngredientEstimator,
  type AiIngredientPortionEstimator,
  type AiIngredientWeightEstimator,
} from './aiEstimate.js';
import type {StoredIngredientNutrition} from './ingredientNutritionCache.js';
import type {ReferenceWeights} from './referenceWeights.js';
import type {NutritionPortion, Per100gValues} from './types.js';
import {resolveIngredientGrams, type GramsResolution} from './unitToGrams.js';

type QueryFn = typeof defaultQuery;

export type AiEstimateFallbackDeps = {
  /** Injectable for tests; defaults to the real AI portion estimator. */
  estimatePortionsAi?: AiIngredientPortionEstimator;
  /** Injectable for tests; defaults to the real AI weight estimator. */
  estimateWeightAi?: AiIngredientWeightEstimator;
  /** Injectable for tests; defaults to the real AI nutrition estimator. */
  estimateNutritionAi?: AiIngredientEstimator;
};

export type AiEstimateFallbackInput = {
  row: StoredIngredientNutrition;
  name: string;
  quantity: number | null;
  unit: string | null;
  referenceWeights?: ReferenceWeights;
};

export type AiEstimateFallbackResult = {
  row: StoredIngredientNutrition;
  grams: number | null;
  usedAiPortion: boolean;
  /** True when a fallback tier supplied grams or core values. */
  applied: boolean;
};

/** True when the row carries every core per-100g value the sum needs. */
export const hasCoreNutritionValues = (
  row: StoredIngredientNutrition,
): boolean =>
  row.caloriesKcal !== null &&
  row.proteinG !== null &&
  row.carbsG !== null &&
  row.fatG !== null;

const UPDATE_PORTIONS_SQL = `
  update ingredient_nutrition
  set portions = $2, portions_ai_estimate = $3, updated_at = now()
  where id = $1
`;

const UPDATE_CORE_VALUES_SQL = `
  update ingredient_nutrition
  set calories_kcal = $2, protein_g = $3, carbs_g = $4, fat_g = $5,
      provenance = $6, updated_at = now()
  where id = $1
`;

const mergePortions = (
  existing: NutritionPortion[],
  additions: NutritionPortion[],
): NutritionPortion[] => {
  const merged = [...existing];
  for (const addition of additions) {
    const key = addition.label.trim().toLowerCase();
    const index = merged.findIndex(
      portion => portion.label.trim().toLowerCase() === key,
    );
    if (index >= 0) {
      merged[index] = addition;
    } else {
      merged.push(addition);
    }
  }
  return merged;
};

/** Persistence is best-effort: the in-memory estimate still counts this run. */
const persistPortions = async (
  row: StoredIngredientNutrition,
  queryFn: QueryFn,
): Promise<void> => {
  try {
    await queryFn(UPDATE_PORTIONS_SQL, [
      row.id,
      /* c8 ignore next -- both call sites persist only after merging portions onto the row, so portions is always set here */
      JSON.stringify(row.portions ?? []),
      row.portionsAreAiEstimate === true,
    ]);
  } catch {
    // The estimate is regenerated on a later refresh if this write
    // failed; the current calculation must not fail with it.
  }
};

const persistCoreValues = async (
  row: StoredIngredientNutrition,
  queryFn: QueryFn,
): Promise<void> => {
  try {
    await queryFn(UPDATE_CORE_VALUES_SQL, [
      row.id,
      row.caloriesKcal,
      row.proteinG,
      row.carbsG,
      row.fatG,
      row.provenance,
    ]);
  } catch {
    // Same best-effort rule as portion persistence.
  }
};

const fillCoreValues = (
  row: StoredIngredientNutrition,
  values: Per100gValues,
): StoredIngredientNutrition | null => {
  const filled: StoredIngredientNutrition = {
    ...row,
    caloriesKcal: row.caloriesKcal ?? values.caloriesKcal,
    proteinG: row.proteinG ?? values.proteinG,
    carbsG: row.carbsG ?? values.carbsG,
    fatG: row.fatG ?? values.fatG,
  };
  if (!hasCoreNutritionValues(filled)) {
    return null;
  }
  // The core values are now estimates: provenance must say so, so
  // totals flag them and the self-upgrade re-check applies.
  return {...filled, provenance: 'ai-estimate'};
};

export const applyAiEstimateFallback = async (
  input: AiEstimateFallbackInput,
  queryFn: QueryFn = defaultQuery,
  deps: AiEstimateFallbackDeps = {},
): Promise<AiEstimateFallbackResult> => {
  const estimatePortionsAi =
    deps.estimatePortionsAi ?? estimateIngredientPortionsFromAi;
  const estimateWeightAi =
    deps.estimateWeightAi ?? estimateIngredientWeightFromAi;
  const estimateNutritionAi =
    deps.estimateNutritionAi ?? estimateIngredientNutritionFromAi;

  const resolveFor = (row: StoredIngredientNutrition): GramsResolution =>
    resolveIngredientGrams(
      input.quantity,
      input.unit,
      input.name,
      row.portions,
      row.portionsAreAiEstimate,
      input.referenceWeights,
    );

  let row = input.row;
  let resolution = resolveFor(row);
  if (resolution.grams !== null && hasCoreNutritionValues(row)) {
    return {row, grams: resolution.grams, usedAiPortion: resolution.usedAiPortion, applied: false};
  }
  const quantity = input.quantity;
  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
    // No quantity and no garnish default (handled by earlier tiers):
    // estimation itself is impossible — the line stays uncounted.
    return {row, grams: resolution.grams, usedAiPortion: resolution.usedAiPortion, applied: false};
  }

  let applied = false;

  if (!hasCoreNutritionValues(row)) {
    try {
      const values = await estimateNutritionAi(input.name);
      const filled = fillCoreValues(row, values);
      if (filled) {
        row = filled;
        applied = true;
        await persistCoreValues(row, queryFn);
      }
    } catch {
      // No estimate available: the line stays unresolved.
      return {row, grams: resolution.grams, usedAiPortion: resolution.usedAiPortion, applied: false};
    }
  }

  if (resolution.grams === null && row.portionsAreAiEstimate !== true) {
    try {
      const portions = await estimatePortionsAi(input.name);
      if (portions.length > 0) {
        row = {
          ...row,
          portions: mergePortions(row.portions ?? [], portions),
          portionsAreAiEstimate: true,
        };
        applied = true;
        await persistPortions(row, queryFn);
        resolution = resolveFor(row);
      }
    } catch {
      // Fall through to the unit-specific weight estimate.
    }
  }

  if (resolution.grams === null) {
    try {
      const totalGrams = await estimateWeightAi(
        input.name,
        quantity,
        input.unit,
      );
      if (Number.isFinite(totalGrams) && totalGrams > 0) {
        const label = input.unit ? `1 ${input.unit}` : `1 ${input.name}`;
        row = {
          ...row,
          portions: mergePortions(row.portions ?? [], [
            {label, grams: totalGrams / quantity},
          ]),
          portionsAreAiEstimate: true,
        };
        applied = true;
        await persistPortions(row, queryFn);
        resolution = resolveFor(row);
      }
    } catch {
      // No estimate available: the line stays unresolved.
    }
  }

  return {
    row,
    grams: resolution.grams,
    usedAiPortion: resolution.usedAiPortion,
    applied,
  };
};
