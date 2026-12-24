import type {MealIngredientInput, NutritionStatus} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {logger} from './logger.js';
import {
  applyAiEstimateFallback,
  hasCoreNutritionValues,
  type AiEstimateFallbackDeps,
} from './nutrition/aiFallback.js';
import {
  buildNutritionDisclaimer,
  sumIngredientNutrition,
} from './nutrition/calculateNutrition.js';
import {
  resolveIngredientNutrition,
  type ResolvedIngredientNutrition,
} from './nutrition/ingredientNutritionCache.js';
import {
  hasReferenceWeights,
  loadReferenceWeightsSafely,
  type ReferenceWeights,
} from './nutrition/referenceWeights.js';
import {resolveIngredientGrams} from './nutrition/unitToGrams.js';
import {calculateSatiety} from './satiety.js';

type QueryFn = typeof defaultQuery;

/**
 * Stored nutrition for one direct meal ingredient (#362), in the recipe
 * nutrition shape: macros are per serving, `preparedWeightG` is the whole
 * entry's weight (all of the entry's servings combined).
 */
export type MealIngredientNutrition = {
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  preparedWeightG: number | null;
  satietyScore: number | null;
  nutritionStatus: NutritionStatus;
  nutritionDisclaimer: string | null;
  /** The `ingredient_nutrition` cache row this entry resolved to (#1051). */
  nutritionId: string | null;
  hasAiEstimate: boolean;
  hasOff: boolean;
};

const failedNutrition: MealIngredientNutrition = {
  calories: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  fiberG: null,
  sugarG: null,
  sodiumMg: null,
  preparedWeightG: null,
  satietyScore: null,
  nutritionStatus: 'failed',
  nutritionDisclaimer: null,
  nutritionId: null,
  hasAiEstimate: false,
  hasOff: false,
};

export type MealIngredientNutritionDeps = {
  /** Injectable for tests; defaults to the real cache resolver. */
  resolve?: (
    name: string,
    queryFn: QueryFn,
  ) => Promise<ResolvedIngredientNutrition>;
  /** Injectable DB reference weights (#1382); loaded from the DB on first need when omitted. */
  referenceWeights?: ReferenceWeights;
  /** Injectable AI estimators for the #1385 fallback; defaults to the real AI tiers. */
  aiFallbackDeps?: AiEstimateFallbackDeps;
};

/**
 * Resolve a direct ingredient's nutrition through the same #1051
 * per-ingredient cache chain recipes use: USDA -> OFF -> stored AI
 * estimate (with the calc-time self-upgrade re-check inside the
 * resolver), then a deterministic per-100g x grams sum for the
 * entry's quantity. There are no user-entered nutrition values.
 *
 * A failed resolution does not fail the meal save — mirroring recipe
 * nutrition, the entry is stored with status 'failed' and null
 * macros, so aggregation treats it as non-contributing (meal totals
 * go 'partial'/'unavailable') instead of inventing numbers.
 */
export const estimateMealIngredientNutrition = async (
  // `servings` here is the entry's servings-to-cook (#363): the
  // calculation covers the amount cooked (the entry's quantity), and
  // the aggregation layer re-scales the stored per-serving macros to
  // the servings actually eaten.
  ingredient: MealIngredientInput & {servings: number},
  queryFn: QueryFn = defaultQuery,
  deps: MealIngredientNutritionDeps = {},
): Promise<MealIngredientNutrition> => {
  try {
    if (ingredient.servings <= 0) {
      return failedNutrition;
    }
    const resolve = deps.resolve ?? resolveIngredientNutrition;
    const resolved = await resolve(ingredient.name, queryFn);
    let resolution = resolveIngredientGrams(
      ingredient.quantity ?? null,
      ingredient.unit ?? null,
      ingredient.name,
      resolved.row.portions,
      resolved.row.portionsAreAiEstimate,
      deps.referenceWeights,
    );
    let loadedReferenceWeights = deps.referenceWeights;
    if (
      resolution.grams === null &&
      !deps.referenceWeights &&
      ingredient.quantity !== null &&
      ingredient.quantity !== undefined &&
      ingredient.quantity > 0
    ) {
      const referenceWeights = await loadReferenceWeightsSafely(queryFn);
      if (hasReferenceWeights(referenceWeights)) {
        loadedReferenceWeights = referenceWeights;
        resolution = resolveIngredientGrams(
          ingredient.quantity,
          ingredient.unit ?? null,
          ingredient.name,
          resolved.row.portions,
          resolved.row.portionsAreAiEstimate,
          referenceWeights,
        );
      }
    }
    // #1385 final fallback: same rule as recipe totals — a line
    // every deterministic tier missed gets a flagged, persisted AI
    // estimate instead of dropping out of the meal's nutrition.
    let effectiveRow = resolved.row;
    if (
      resolution.grams === null ||
      !hasCoreNutritionValues(effectiveRow)
    ) {
      const fallback = await applyAiEstimateFallback(
        {
          row: effectiveRow,
          name: ingredient.name,
          quantity: ingredient.quantity ?? null,
          unit: ingredient.unit ?? null,
          referenceWeights: loadedReferenceWeights,
        },
        queryFn,
        deps.aiFallbackDeps,
      );
      effectiveRow = fallback.row;
      resolution = {
        grams: fallback.grams,
        usedAiPortion: fallback.usedAiPortion,
      };
    }
    const totals = sumIngredientNutrition([
      {
        values: effectiveRow,
        grams: resolution.grams,
        provenance: effectiveRow.provenance,
        usedAiPortion: resolution.usedAiPortion,
      },
    ]);
    if (totals.contributingCount === 0) {
      return failedNutrition;
    }
    const satiety = calculateSatiety({
      calories: totals.calories,
      protein: totals.proteinG,
      fat: totals.fatG,
      totalCarbs: totals.carbsG,
      fiber: totals.fiberKnownG,
      sugar: totals.sugarG ?? 0,
      sodium: totals.sodiumMg ?? 0,
      weight: totals.preparedWeightG,
    });
    const servings = ingredient.servings;
    return {
      calories: totals.calories / servings,
      proteinG: totals.proteinG / servings,
      carbsG: totals.carbsG / servings,
      fatG: totals.fatG / servings,
      fiberG: totals.fiberG === null ? null : totals.fiberG / servings,
      sugarG: totals.sugarG === null ? null : totals.sugarG / servings,
      sodiumMg: totals.sodiumMg === null ? null : totals.sodiumMg / servings,
      preparedWeightG: totals.preparedWeightG,
      satietyScore: satiety.score,
      nutritionStatus: 'ready',
      nutritionDisclaimer: buildNutritionDisclaimer(
        totals.hasAiEstimate,
        totals.hasOff,
      ),
      nutritionId: resolved.row.id,
      hasAiEstimate: totals.hasAiEstimate,
      hasOff: totals.hasOff,
    };
  } catch (error) {
    // Log the cause (never the ingredient text): without it, a source
    // outage, bad AI output, and a satiety failure are indistinguishable
    // behind the stored 'failed' status.
    logger.warn({err: error}, 'Meal ingredient nutrition resolution failed');
    return failedNutrition;
  }
};
