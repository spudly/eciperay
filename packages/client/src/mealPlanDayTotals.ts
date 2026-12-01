import type {
  AggregatedNutrition,
  MealPlanEntry,
} from '@eciperay/types';

import {netCarbsG} from './nutritionTabRows.js';
import type {MealPlanDayGroup} from './mealPlanDayGroups.js';

export const sumDayTotals = (entries: MealPlanEntry[]): AggregatedNutrition | null => {
  let contributing = 0;
  let partial = false;
  const totals = {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0 as number | null,
    sugarG: 0,
    sodiumMg: 0,
    preparedWeightG: 0,
  };
  let satietyWeightedSum = 0;
  let satietyWeight = 0;
  for (const entry of entries) {
    const nutrition = entry.nutrition;
    if (!nutrition || nutrition.status === 'unavailable') {
      partial = true;
      continue;
    }
    contributing += 1;
    if (nutrition.status !== 'ready') {
      partial = true;
    }
    const scale = entry.quantity;
    totals.calories += nutrition.calories * scale;
    totals.proteinG += nutrition.proteinG * scale;
    totals.carbsG += nutrition.carbsG * scale;
    totals.fatG += nutrition.fatG * scale;
    // Unknown fiber (any contributor) makes the day's fiber unknown, so
    // net carbs is omitted for the day rather than overstated (#613).
    totals.fiberG =
      totals.fiberG === null || nutrition.fiberG === null
        ? null
        : totals.fiberG + nutrition.fiberG * scale;
    totals.sugarG += nutrition.sugarG * scale;
    totals.sodiumMg += nutrition.sodiumMg * scale;
    totals.preparedWeightG += nutrition.preparedWeightG * scale;
    if (nutrition.satietyScore !== null && nutrition.preparedWeightG > 0) {
      satietyWeightedSum +=
        nutrition.satietyScore * nutrition.preparedWeightG * scale;
      satietyWeight += nutrition.preparedWeightG * scale;
    }
  }
  if (contributing === 0) {
    return null;
  }
  return {
    ...totals,
    satietyScore: satietyWeight > 0 ? satietyWeightedSum / satietyWeight : null,
    status: partial ? 'partial' : 'ready',
  };
};

/**
 * The DS week view's per-day totals rows for one day group (#660): the same
 * pre-labelled `{ label, valueLabel }` rows as the weekly-totals band, composed
 * from the day's eaten totals. Returns empty rows plus no satiety label for a
 * day with no usable nutrition.
 */
export const buildMealPlanDayTotals = (
  group: MealPlanDayGroup,
): {
  dailyTotals: {label: string; valueLabel: string}[];
  satietyLabel?: string;
} => {
  const totals = group.totals;
  if (!totals) {
    return {dailyTotals: []};
  }
  return {
    dailyTotals: [
      {label: 'Calories', valueLabel: `${Math.round(totals.calories)} cal`},
      {label: 'Protein', valueLabel: `${Math.round(totals.proteinG)}g protein`},
      {label: 'Carbs', valueLabel: `${Math.round(totals.carbsG)}g carbs`},
      // Net carbs via the canonical helper (#613); the row is omitted
      // when the day's fiber is unknown.
      ...(() => {
        const net = netCarbsG(totals);
        return net === null
          ? []
          : [
              {
                label: 'Net carbs',
                valueLabel: `${Math.round(net)}g net carbs`,
              },
            ];
      })(),
      {label: 'Fat', valueLabel: `${Math.round(totals.fatG)}g fat`},
    ],
    ...(totals.satietyScore === null
      ? {}
      : {satietyLabel: `Satiety ${Math.round(totals.satietyScore)}`}),
  };
};

