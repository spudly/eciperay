import type {
  AggregatedNutrition,
  AggregatedNutritionStatus,
  MealPlanNutrition,
} from '@eciperay/types';

import {roundNutritionValues} from './nutrition/roundNutrition.js';
import {calculateSatiety} from './satiety.js';

export type RecipePortionNutritionInput = {
  servings: number;
  recipeServings: number;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  preparedWeightG: number | null;
  nutritionStatus: string | null;
  accessLost?: boolean;
  containsAiEstimate?: boolean;
  containsOffValues?: boolean;
};

type MacroTotals = {
  containsAiEstimate: boolean;
  containsOffValues: boolean;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number | null;
  // Sum of the KNOWN fiber contributions only (unknown counts as 0).
  // Internal: feeds satiety, which historically used the known total
  // even when the aggregate fiberG is unknown (null). Never exposed
  // through the public aggregate output.
  fiberKnownG: number;
  sugarG: number;
  sodiumMg: number;
  preparedWeightG: number;
};

const emptyTotals = (): MacroTotals => ({
  containsAiEstimate: false,
  containsOffValues: false,
  calories: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
  fiberG: 0,
  fiberKnownG: 0,
  sugarG: 0,
  sodiumMg: 0,
  preparedWeightG: 0,
});

const isReadyPortion = (portion: RecipePortionNutritionInput): boolean =>
  !portion.accessLost &&
  // #1276: a 'partial' portion has real (understated) totals — it
  // contributes them, and the aggregate inherits 'partial' below
  // instead of dropping the portion or presenting it as complete.
  (portion.nutritionStatus === 'ready' ||
    portion.nutritionStatus === 'partial') &&
  typeof portion.calories === 'number' &&
  typeof portion.proteinG === 'number' &&
  typeof portion.carbsG === 'number' &&
  typeof portion.fatG === 'number' &&
  typeof portion.preparedWeightG === 'number' &&
  portion.recipeServings > 0;

export const scalePortion = (
  portion: RecipePortionNutritionInput,
): MacroTotals => {
  // Stored macros are per serving (NutritionInfo), so a portion of
  // `servings` servings contributes per-serving × servings. The prepared
  // weight is stored for the whole recipe, so it scales by the fraction
  // of the recipe the portion represents.
  // Guard the division: a non-positive basis has no defined fraction
  // of the whole, so it contributes no prepared weight rather than
  // Infinity/NaN. (Ready portions are already gated on a positive
  // basis by isReadyPortion; direct callers get the same safety.)
  const weightScale =
    portion.recipeServings > 0 ? portion.servings / portion.recipeServings : 0;
  return {
    containsAiEstimate: portion.containsAiEstimate ?? false,
    containsOffValues: portion.containsOffValues ?? false,
    calories: (portion.calories ?? 0) * portion.servings,
    proteinG: (portion.proteinG ?? 0) * portion.servings,
    carbsG: (portion.carbsG ?? 0) * portion.servings,
    fatG: (portion.fatG ?? 0) * portion.servings,
    // Unknown fiber stays unknown (#613 review): treating it as 0 would
    // overstate net carbs computed from the aggregate.
    fiberG:
      portion.servings === 0
        ? 0
        : portion.fiberG === null
          ? null
          : portion.fiberG * portion.servings,
    fiberKnownG: (portion.fiberG ?? 0) * portion.servings,
    sugarG: (portion.sugarG ?? 0) * portion.servings,
    sodiumMg: (portion.sodiumMg ?? 0) * portion.servings,
    preparedWeightG: (portion.preparedWeightG ?? 0) * weightScale,
  };
};

const addTotals = (a: MacroTotals, b: MacroTotals): MacroTotals => ({
  containsAiEstimate: a.containsAiEstimate || b.containsAiEstimate,
  containsOffValues: a.containsOffValues || b.containsOffValues,
  calories: a.calories + b.calories,
  proteinG: a.proteinG + b.proteinG,
  carbsG: a.carbsG + b.carbsG,
  fatG: a.fatG + b.fatG,
  fiberG:
    a.fiberG === null || b.fiberG === null ? null : a.fiberG + b.fiberG,
  fiberKnownG: a.fiberKnownG + b.fiberKnownG,
  sugarG: a.sugarG + b.sugarG,
  sodiumMg: a.sodiumMg + b.sodiumMg,
  preparedWeightG: a.preparedWeightG + b.preparedWeightG,
});

const multiplyTotals = (
  totals: MacroTotals,
  quantity: number,
): MacroTotals => ({
  containsAiEstimate: totals.containsAiEstimate,
  containsOffValues: totals.containsOffValues,
  calories: totals.calories * quantity,
  proteinG: totals.proteinG * quantity,
  carbsG: totals.carbsG * quantity,
  fatG: totals.fatG * quantity,
  fiberG: totals.fiberG === null ? null : totals.fiberG * quantity,
  fiberKnownG: totals.fiberKnownG * quantity,
  sugarG: totals.sugarG * quantity,
  sodiumMg: totals.sodiumMg * quantity,
  preparedWeightG: totals.preparedWeightG * quantity,
});

const divideTotals = (totals: MacroTotals, divisor: number): MacroTotals =>
  multiplyTotals(totals, 1 / divisor);

const resolveStatus = (
  totalCount: number,
  contributingCount: number,
): AggregatedNutritionStatus => {
  if (totalCount === 0 || contributingCount === 0) {
    return 'unavailable';
  }
  if (contributingCount < totalCount) {
    return 'partial';
  }
  return 'ready';
};

const satietyForTotals = (totals: MacroTotals): number | null => {
  // calculateSatiety throws for non-positive calories as well as weight:
  // a ready portion only requires calories to be a number, so a
  // zero-calorie recipe with a positive prepared weight must omit the
  // score here instead of throwing out of every meal / plan load.
  if (totals.preparedWeightG <= 0 || totals.calories <= 0) {
    return null;
  }
  return calculateSatiety({
    calories: totals.calories,
    protein: totals.proteinG,
    fat: totals.fatG,
    totalCarbs: totals.carbsG,
    fiber: totals.fiberKnownG,
    sugar: totals.sugarG,
    sodium: totals.sodiumMg,
    weight: totals.preparedWeightG,
  }).score;
};

const toAggregatedNutrition = (
  totals: MacroTotals,
  status: AggregatedNutritionStatus,
): AggregatedNutrition => {
  const {fiberKnownG: _fiberKnownG, ...publicTotals} = totals;
  // Portion scaling re-multiplies stored per-serving values, so round
  // the aggregate output too (#1271) — otherwise meal/plan totals
  // reintroduce the raw floats the recipe values were rounded of.
  // Satiety is computed from the unrounded totals, as before.
  return {
    ...publicTotals,
    ...roundNutritionValues(publicTotals),
    satietyScore: status === 'unavailable' ? null : satietyForTotals(totals),
    status,
  };
};

const totalsFromAggregated = (nutrition: AggregatedNutrition): MacroTotals => ({
  containsAiEstimate: nutrition.containsAiEstimate ?? false,
  containsOffValues: nutrition.containsOffValues ?? false,
  calories: nutrition.calories,
  proteinG: nutrition.proteinG,
  carbsG: nutrition.carbsG,
  fatG: nutrition.fatG,
  fiberG: nutrition.fiberG,
  fiberKnownG: nutrition.fiberG ?? 0,
  sugarG: nutrition.sugarG,
  sodiumMg: nutrition.sodiumMg,
  preparedWeightG: nutrition.preparedWeightG,
});

export const aggregateRecipePortionsNutrition = (
  portions: RecipePortionNutritionInput[],
): AggregatedNutrition => {
  let contributing = 0;
  let anyPartial = false;
  let totals = emptyTotals();
  for (const portion of portions) {
    if (!isReadyPortion(portion)) {
      continue;
    }
    contributing += 1;
    anyPartial ||= portion.nutritionStatus === 'partial';
    totals = addTotals(totals, scalePortion(portion));
  }
  const status = resolveStatus(portions.length, contributing);
  return toAggregatedNutrition(
    totals,
    anyPartial && status === 'ready' ? 'partial' : status,
  );
};

export type PlanNutritionEntryInput =
  | {
      kind: 'portions';
      portions: RecipePortionNutritionInput[];
      quantity: number;
    }
  | {kind: 'aggregated'; nutrition: AggregatedNutrition; quantity: number};

export const aggregatePlanNutrition = (
  entries: PlanNutritionEntryInput[],
  dayCount: number | null,
): MealPlanNutrition => {
  let contributing = 0;
  let totals = emptyTotals();

  for (const entry of entries) {
    if (entry.kind === 'aggregated') {
      if (entry.nutrition.status === 'unavailable') {
        continue;
      }
      contributing += 1;
      totals = addTotals(
        totals,
        multiplyTotals(totalsFromAggregated(entry.nutrition), entry.quantity),
      );
      continue;
    }

    const aggregated = aggregateRecipePortionsNutrition(entry.portions);
    if (aggregated.status === 'unavailable') {
      continue;
    }
    contributing += 1;
    totals = addTotals(
      totals,
      multiplyTotals(totalsFromAggregated(aggregated), entry.quantity),
    );
  }

  const status = resolveStatus(entries.length, contributing);
  const whole = toAggregatedNutrition(totals, status);
  const perDay =
    typeof dayCount === 'number' && dayCount >= 1 && status !== 'unavailable'
      ? toAggregatedNutrition(divideTotals(totals, dayCount), status)
      : null;

  return {...whole, perDay};
};

export const planDayCount = (
  startsOn: string | null,
  endsOn: string | null,
): number | null => {
  if (!startsOn || !endsOn) {
    return null;
  }
  const start = Date.parse(`${startsOn}T00:00:00.000Z`);
  const end = Date.parse(`${endsOn}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }
  return Math.floor((end - start) / 86_400_000) + 1;
};
