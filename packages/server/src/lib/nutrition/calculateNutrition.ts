/**
 * Deterministic per-ingredient nutrition calculation for #1051
 * (calc rewiring tranche): a recipe's or meal ingredient's totals are
 * a pure sum of its ingredients' cached per-100g values, each scaled
 * by its quantity converted to grams. No AI call and no estimation
 * happens here — resolution (USDA -> OFF -> stored AI estimate, with
 * the calc-time self-upgrade re-check) is the cache resolver's job;
 * this module only adds up what it resolved to.
 *
 * Provenance is preserved through the sum: the result records whether
 * any contributing ingredient's values are an AI estimate or came
 * from Open Food Facts, so the stored aggregate flags
 * (`nutrition_has_ai_estimate` / `nutrition_has_off`) describe the
 * actual ingredient mix.
 */

import type {IngredientNutritionProvenance, Per100gValues} from './types.js';

export type IngredientNutritionContribution = {
  values: Per100gValues;
  grams: number | null;
  provenance: IngredientNutritionProvenance;
  /** The grams came from an AI-estimated portion (#1279 tier 4). */
  usedAiPortion?: boolean;
};

export type SummedNutrition = {
  /** Whole-recipe / whole-entry totals (all servings combined). */
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Null when any contributing ingredient's fiber is unknown (#613). */
  fiberG: number | null;
  /** Sum of the known fiber contributions; feeds satiety. */
  fiberKnownG: number;
  /** Null when any contributing ingredient's sugar is unknown. */
  sugarG: number | null;
  /** Null when any contributing ingredient's sodium is unknown. */
  sodiumMg: number | null;
  preparedWeightG: number;
  hasAiEstimate: boolean;
  hasOff: boolean;
  contributingCount: number;
  skippedCount: number;
};

export const sumIngredientNutrition = (
  contributions: IngredientNutritionContribution[],
): SummedNutrition => {
  const totals: SummedNutrition = {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    fiberKnownG: 0,
    sugarG: 0,
    sodiumMg: 0,
    preparedWeightG: 0,
    hasAiEstimate: false,
    hasOff: false,
    contributingCount: 0,
    skippedCount: 0,
  };
  let fiberUnknown = false;
  let sugarUnknown = false;
  let sodiumUnknown = false;

  for (const {values, grams, provenance, usedAiPortion} of contributions) {
    if (
      grams === null ||
      values.caloriesKcal === null ||
      values.proteinG === null ||
      values.carbsG === null ||
      values.fatG === null
    ) {
      totals.skippedCount += 1;
      continue;
    }
    const scale = grams / 100;
    totals.calories += values.caloriesKcal * scale;
    totals.proteinG += values.proteinG * scale;
    totals.carbsG += values.carbsG * scale;
    totals.fatG += values.fatG * scale;
    if (values.fiberG === null) {
      fiberUnknown = true;
    } else {
      totals.fiberKnownG += values.fiberG * scale;
    }
    if (values.sugarG === null) {
      sugarUnknown = true;
    } else {
      /* c8 ignore next -- totals start at 0 and only ever hold numbers, so the fallback never engages */
      totals.sugarG = (totals.sugarG ?? 0) + values.sugarG * scale;
    }
    if (values.sodiumMg === null) {
      sodiumUnknown = true;
    } else {
      /* c8 ignore next -- totals start at 0 and only ever hold numbers, so the fallback never engages */
      totals.sodiumMg = (totals.sodiumMg ?? 0) + values.sodiumMg * scale;
    }
    totals.preparedWeightG += grams;
    totals.hasAiEstimate ||= provenance === 'ai-estimate' || usedAiPortion === true;
    totals.hasOff ||= provenance === 'open_food_facts';
    totals.contributingCount += 1;
  }

  totals.fiberG = fiberUnknown ? null : totals.fiberKnownG;
  if (sugarUnknown) {
    totals.sugarG = null;
  }
  if (sodiumUnknown) {
    totals.sodiumMg = null;
  }
  return totals;
};

/**
 * Deterministic disclaimer naming the tiers that actually contributed.
 * This string is the rendered flagging/attribution surface for recipe
 * nutrition (#1051 UI tranche): AI-estimated values are flagged as
 * estimated in words — never presented as measured data — and
 * OFF-sourced values carry the Open Food Facts attribution the ODbL
 * requires wherever those values are shown.
 */
/**
 * Disclaimer for a PARTIAL total (#1276): some ingredients could not be
 * counted (no gram conversion or no usable values), so the stored
 * totals understate the recipe. The totals must never read as complete
 * while this applies — the status is 'partial' and this sentence rides
 * alongside the totals wherever the disclaimer is shown.
 */
export const buildPartialNutritionDisclaimer = (
  hasAiEstimate: boolean,
  hasOff: boolean,
  skippedCount: number,
): string =>
  `${buildNutritionDisclaimer(hasAiEstimate, hasOff)} Partial totals: ${skippedCount} ingredient${skippedCount === 1 ? '' : 's'} could not be counted, so the true totals are higher than shown.`;

export const buildNutritionDisclaimer = (
  hasAiEstimate: boolean,
  hasOff: boolean,
): string => {
  const sources = ['USDA FoodData Central'];
  if (hasOff) {
    sources.push('Open Food Facts');
  }
  if (hasAiEstimate) {
    sources.push('AI estimates for ingredients no source covers');
  }
  const sentences = [
    `Nutrition calculated per ingredient from ${sources.join(', ')}.`,
  ];
  if (hasAiEstimate) {
    sentences.push(
      'Some values are AI estimates, not measured data — treat them as estimates.',
    );
  }
  if (hasOff) {
    sentences.push(
      'Contains data from Open Food Facts contributors, available under the Open Database License (ODbL).',
    );
  }
  return sentences.join(' ');
};
