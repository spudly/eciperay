import type {
  AggregatedNutrition,
  MealPlanEntry,
} from '@eciperay/types';

import {netCarbsG} from './nutritionTabRows.js';
import type {MealPlanDayGroup} from './mealPlanDayGroups.js';

type DayTotalsAccumulator = {
  contributing: number;
  partial: boolean;
  totals: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number | null;
    sugarG: number;
    sodiumMg: number;
    preparedWeightG: number;
  };
  satietyWeightedSum: number;
  satietyWeight: number;
};

const emptyDayTotalsAccumulator = (): DayTotalsAccumulator => ({
  contributing: 0,
  partial: false,
  totals: {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 0,
    preparedWeightG: 0,
  },
  satietyWeightedSum: 0,
  satietyWeight: 0,
});

const addEntryToDayTotals = (
  acc: DayTotalsAccumulator,
  entry: MealPlanEntry,
): void => {
  const nutrition = entry.nutrition;
  if (!nutrition || nutrition.status === 'unavailable') {
    acc.partial = true;
    return;
  }
  acc.contributing += 1;
  if (nutrition.status !== 'ready') {
    acc.partial = true;
  }
  const scale = entry.quantity;
  const {totals} = acc;
  totals.calories += nutrition.calories * scale;
  totals.proteinG += nutrition.proteinG * scale;
  totals.carbsG += nutrition.carbsG * scale;
  totals.fatG += nutrition.fatG * scale;
  totals.sugarG += nutrition.sugarG * scale;
  totals.sodiumMg += nutrition.sodiumMg * scale;
  totals.preparedWeightG += nutrition.preparedWeightG * scale;
  addFiberAndSatietyToDayTotals(acc, nutrition, scale);
};

const addFiberAndSatietyToDayTotals = (
  acc: DayTotalsAccumulator,
  nutrition: NonNullable<MealPlanEntry['nutrition']>,
  scale: number,
): void => {
  const {totals} = acc;
  // Unknown fiber (any contributor) makes the day's fiber unknown, so
  // net carbs is omitted for the day rather than overstated (#613).
  totals.fiberG =
    totals.fiberG === null || nutrition.fiberG === null
      ? null
      : totals.fiberG + nutrition.fiberG * scale;
  if (nutrition.satietyScore !== null && nutrition.preparedWeightG > 0) {
    acc.satietyWeightedSum +=
      nutrition.satietyScore * nutrition.preparedWeightG * scale;
    acc.satietyWeight += nutrition.preparedWeightG * scale;
  }
};

export const sumDayTotals = (
  entries: MealPlanEntry[],
): AggregatedNutrition | null => {
  const acc = emptyDayTotalsAccumulator();
  for (const entry of entries) {
    addEntryToDayTotals(acc, entry);
  }
  if (acc.contributing === 0) {
    return null;
  }
  return {
    ...acc.totals,
    satietyScore:
      acc.satietyWeight > 0 ? acc.satietyWeightedSum / acc.satietyWeight : null,
    status: acc.partial ? 'partial' : 'ready',
  };
};

const netCarbsRow = (
  totals: AggregatedNutrition,
): {label: string; valueLabel: string}[] => {
  const net = netCarbsG(totals);
  return net === null
    ? []
    : [{label: 'Net carbs', valueLabel: `${Math.round(net)}g net carbs`}];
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
      ...netCarbsRow(totals),
      {label: 'Fat', valueLabel: `${Math.round(totals.fatG)}g fat`},
    ],
    ...(totals.satietyScore === null
      ? {}
      : {satietyLabel: `Satiety ${Math.round(totals.satietyScore)}`}),
  };
};

