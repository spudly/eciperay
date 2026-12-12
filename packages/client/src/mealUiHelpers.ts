import type {
  AggregatedNutrition,
  MealIngredientMember,
  MealPlanNutrition,
  NutritionGoals,
} from '@eciperay/types';

import {netCarbsG, nutritionProvenanceNote} from './nutritionTabRows.js';

/**
 * One direct-ingredient row of the meal form (#362 tranche 2), mirroring the DS
 * MealFormPage ingredient shape: quantity / unit / servings cross the DS
 * boundary as free-text strings, so the row keeps them as entered and
 * parsing/validation happens host-side in buildMealInputFromForm.
 */
export type MealFormIngredient = {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  /** Servings to cook, as entered (#363). */
  servings: string;
  /** Servings to eat, as entered (#363); defaults to cook when blank. */
  servingsToEat: string;
};

export const mealIngredientsToForm = (
  ingredients: MealIngredientMember[],
): MealFormIngredient[] =>
  ingredients.map((ingredient, index) => ({
    id: `ingredient-${index}`,
    name: ingredient.name,
    quantity: ingredient.quantity === null ? '' : String(ingredient.quantity),
    unit: ingredient.unit ?? '',
    servings: String(ingredient.servingsToCook),
    servingsToEat: String(ingredient.servingsToEat),
  }));

export const formatSimpleNutrition = (
  nutrition: AggregatedNutrition | null | undefined,
): string | null => {
  if (!nutrition || nutrition.status === 'unavailable') {
    return null;
  }
  const parts = [
    `${Math.round(nutrition.calories)} cal`,
    `${Math.round(nutrition.proteinG)}g protein`,
    `${Math.round(nutrition.carbsG)}g carbs`,
    `${Math.round(nutrition.fatG)}g fat`,
  ];
  // Net carbs beside total carbs (#613), computed by the canonical helper
  // from the summed values; omitted when any contributor's fiber is
  // unknown (the aggregate fiber is then null).
  const net = netCarbsG(nutrition);
  if (net !== null) {
    parts.splice(3, 0, `${Math.round(net)}g net carbs`);
  }
  if (nutrition.satietyScore !== null) {
    parts.push(`satiety ${Math.round(nutrition.satietyScore)}`);
  }
  // #1051: a total that includes AI-estimated values is flagged as
  // estimated, and OFF-sourced values carry their attribution, on
  // every surface this line renders (meal detail, plan detail,
  // plan entry subtitles).
  const provenanceNote = nutritionProvenanceNote(nutrition);
  if (provenanceNote) {
    parts.push(provenanceNote);
  }
  return parts.join(' · ');
};

export const defaultNutritionGoals = (): NutritionGoals => ({
  caloriesMin: null,
  caloriesMax: null,
  proteinGMin: null,
  proteinGMax: null,
  carbsGMin: null,
  carbsGMax: null,
  fatGMin: null,
  fatGMax: null,
  satietyScoreMin: null,
  satietyScoreMax: null,
});

/**
 * The DS MealPlanDetailPage weekly-totals band's view-model (#363 / DS #414):
 * the plan's eaten totals and per-day averages as field-labelled rows (the DS
 * page composes the "· Weekly total" / "· Daily average" wording and pairs rows
 * by label). Totals come from the plan nutrition itself; averages from its
 * `perDay` (null for undated plans, in which case the band carries totals
 * only). Returns null when there is no usable nutrition, so hosts can pass the
 * result straight to the page.
 */
type WeeklyTotalsField = {
  label: string;
  pick: (n: AggregatedNutrition) => number;
  format: (value: number) => string;
};

// DS #414 contract: rows are labelled by field only — the DS page
// pairs each average to its total by exact label match and composes
// the kind wording into the rendered label itself ("Calories ·
// Weekly total" / "Calories · Daily average").
const WEEKLY_TOTALS_FIELDS: WeeklyTotalsField[] = [
  {
    label: 'Calories',
    pick: n => n.calories,
    format: v => `${Math.round(v)} cal`,
  },
  {
    label: 'Protein',
    pick: n => n.proteinG,
    format: v => `${Math.round(v)}g protein`,
  },
  {label: 'Carbs', pick: n => n.carbsG, format: v => `${Math.round(v)}g carbs`},
  {label: 'Fat', pick: n => n.fatG, format: v => `${Math.round(v)}g fat`},
];

type WeeklyTotalsRow = {label: string; valueLabel: string};

const insertNetCarbsRows = (
  totals: WeeklyTotalsRow[],
  averages: WeeklyTotalsRow[],
  nutrition: MealPlanNutrition,
): void => {
  // Net carbs row (#613) sits immediately after Carbs in both bands, via
  // the canonical helper on the summed values; omitted when fiber is
  // unknown. The DS pairs totals/averages by label, and both bands omit
  // together because per-day fiber is unknown exactly when total fiber is.
  const netTotal = netCarbsG(nutrition);
  if (netTotal !== null) {
    const carbsIndex = totals.findIndex(row => row.label === 'Carbs');
    totals.splice(carbsIndex + 1, 0, {
      label: 'Net carbs',
      valueLabel: `${Math.round(netTotal)}g net carbs`,
    });
    const netAverage = nutrition.perDay ? netCarbsG(nutrition.perDay) : null;
    if (netAverage !== null) {
      const avgCarbsIndex = averages.findIndex(row => row.label === 'Carbs');
      averages.splice(avgCarbsIndex + 1, 0, {
        label: 'Net carbs',
        valueLabel: `${Math.round(netAverage)}g net carbs`,
      });
    }
  }
};

export const buildWeeklyTotalsBand = (
  nutrition: MealPlanNutrition | null | undefined,
): {
  totals: {label: string; valueLabel: string}[];
  averages: {label: string; valueLabel: string}[];
} | null => {
  if (!nutrition || nutrition.status === 'unavailable') {
    return null;
  }
  const fields = WEEKLY_TOTALS_FIELDS;
  const totals = fields.map(field => ({
    label: field.label,
    valueLabel: field.format(field.pick(nutrition)),
  }));
  const perDay = nutrition.perDay;
  const averages = perDay
    ? fields.map(field => ({
        label: field.label,
        valueLabel: field.format(field.pick(perDay)),
      }))
    : [];
  insertNetCarbsRows(totals, averages, nutrition);
  return {totals, averages};
};

export {
  buildMealInputFromForm,
  buildMealPlanInputFromForm,
  mealPlanEntryKey,
  parseMealPlanEntryKey,
} from './mealFormInputs.js';
