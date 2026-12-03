import type {AggregatedNutrition, MealPlanEntry} from '@eciperay/types';

import type {MealPlanDayGroup} from './mealPlanDayGroups.js';
import {buildMealPlanDayTotals, sumDayTotals} from './mealPlanDayTotals.js';

const nutrition = (
  overrides: Partial<AggregatedNutrition> = {},
): AggregatedNutrition => ({
  calories: 500,
  proteinG: 30,
  carbsG: 50,
  fatG: 20,
  fiberG: 5,
  sugarG: 10,
  sodiumMg: 400,
  preparedWeightG: 300,
  satietyScore: 60,
  status: 'ready',
  ...overrides,
});

const recipeEntry = (
  id: string,
  overrides: Partial<Extract<MealPlanEntry, {type: 'recipe'}>> = {},
): MealPlanEntry => ({
  type: 'recipe',
  id,
  recipeId: `r-${id}`,
  sortOrder: 0,
  quantity: 1,
  day: '2026-11-16',
  servingsToCook: 2,
  servingsToEat: 1,
  title: `Recipe ${id}`,
  imageUrl: null,
  recipeServings: 2,
  accessLost: false,
  nutrition: nutrition(),
  satietyScore: 60,
  nutritionStatus: 'ready',
  calories: 500,
  proteinG: 30,
  carbsG: 50,
  fatG: 20,
  ...overrides,
});

describe('sumDayTotals', () => {
  test('a contributing entry whose nutrition is only partial marks the day partial', () => {
    const totals = sumDayTotals([
      recipeEntry('e1', {nutrition: nutrition({status: 'partial'})}),
    ]);

    expect(totals?.status).toBe('partial');
    expect(totals?.calories).toBe(500);
  });

  test('fiber stays unknown once any contributor has unknown fiber, even when a later contributor knows it', () => {
    const totals = sumDayTotals([
      recipeEntry('e1', {nutrition: nutrition({fiberG: null})}),
      recipeEntry('e2', {nutrition: nutrition({fiberG: 7})}),
    ]);

    expect(totals?.fiberG).toBeNull();
    expect(totals?.calories).toBe(1000);
  });

  test('fiber sums when the first contributor knows it and a later one does not', () => {
    const totals = sumDayTotals([
      recipeEntry('e1', {nutrition: nutrition({fiberG: 7})}),
      recipeEntry('e2', {nutrition: nutrition({fiberG: null})}),
    ]);

    expect(totals?.fiberG).toBeNull();
  });

  test('satiety is null when no contributor carries a satiety score', () => {
    const totals = sumDayTotals([
      recipeEntry('e1', {nutrition: nutrition({satietyScore: null})}),
    ]);

    expect(totals?.satietyScore).toBeNull();
    expect(totals?.status).toBe('ready');
  });

  test('satiety is null when contributors carry a score but no prepared weight', () => {
    const totals = sumDayTotals([
      recipeEntry('e1', {
        nutrition: nutrition({satietyScore: 80, preparedWeightG: 0}),
      }),
    ]);

    expect(totals?.satietyScore).toBeNull();
    expect(totals?.preparedWeightG).toBe(0);
  });
});

describe('buildMealPlanDayTotals', () => {
  const group = (totals: AggregatedNutrition | null): MealPlanDayGroup => ({
    day: '2026-11-16',
    entries: [],
    totals,
  });

  test('omits the net-carbs row when the day fiber is unknown', () => {
    const {dailyTotals, satietyLabel} = buildMealPlanDayTotals(
      group(nutrition({fiberG: null, satietyScore: 60})),
    );

    expect(dailyTotals.map(row => row.label)).toEqual([
      'Calories',
      'Protein',
      'Carbs',
      'Fat',
    ]);
    expect(satietyLabel).toBe('Satiety 60');
  });

  test('omits the satiety label when the day satiety score is null', () => {
    const {dailyTotals, satietyLabel} = buildMealPlanDayTotals(
      group(nutrition({satietyScore: null})),
    );

    expect(satietyLabel).toBeUndefined();
    expect(dailyTotals.map(row => row.label)).toEqual([
      'Calories',
      'Protein',
      'Carbs',
      'Net carbs',
      'Fat',
    ]);
  });

  test('a day summed from a fiber-unknown entry has no net-carbs row and no satiety label', () => {
    const totals = sumDayTotals([
      recipeEntry('e1', {
        nutrition: nutrition({fiberG: null, satietyScore: null}),
      }),
    ]);
    const {dailyTotals, satietyLabel} = buildMealPlanDayTotals(
      group(totals),
    );

    expect(dailyTotals.map(row => row.label)).not.toContain('Net carbs');
    expect(satietyLabel).toBeUndefined();
  });
});
