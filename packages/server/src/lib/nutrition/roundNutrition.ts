/**
 * Nutrition-label rounding for #1271: computed nutrition totals are
 * raw float sums (per-100g values x grams), so without rounding the
 * API returns values like 0.000625 g fat or 67.446875 mg sodium that
 * no nutrition label would show. Rounding lives here — at the source
 * (storage in refreshRecipeNutrition and the row-mapping layer that
 * serves stored rows) — so the API, web, and app all agree instead of
 * each surface formatting its own way.
 *
 * Rules: calories to a whole number; macros (protein, carbs, fat,
 * fiber, sugar) to at most one decimal; sodium to whole mg; prepared
 * weight to whole grams. Tiny values round to 0 (0.000625 g fat -> 0).
 */

// Rounding can produce -0 (e.g. Math.round(-0.4) is -0), and -0 fails
// Object.is equality against 0 and can surface as "-0" to callers, so
// zero results are normalized to +0 — `-0 === 0` is true, which makes
// returning the literal 0 here do exactly that conversion.
const normalizeZero = (value: number): number => (value === 0 ? 0 : value);

export const roundNutritionWhole = (value: number): number =>
  normalizeZero(Math.round(value));

export const roundNutritionOneDecimal = (value: number): number =>
  normalizeZero(Math.round(value * 10) / 10);

export const roundNullableWhole = (value: number | null): number | null =>
  value === null ? null : roundNutritionWhole(value);

export const roundNullableOneDecimal = (
  value: number | null,
): number | null =>
  value === null ? null : roundNutritionOneDecimal(value);

export type NutritionValuesToRound = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  preparedWeightG: number;
};

/** Rounds a full set of nutrition values in place of the raw floats. */
export const roundNutritionValues = <T extends NutritionValuesToRound>(
  values: T,
): T => ({
  ...values,
  calories: roundNutritionWhole(values.calories),
  proteinG: roundNutritionOneDecimal(values.proteinG),
  carbsG: roundNutritionOneDecimal(values.carbsG),
  fatG: roundNutritionOneDecimal(values.fatG),
  fiberG: roundNullableOneDecimal(values.fiberG),
  sugarG: roundNullableOneDecimal(values.sugarG),
  sodiumMg: roundNullableWhole(values.sodiumMg),
  preparedWeightG: roundNutritionWhole(values.preparedWeightG),
});
