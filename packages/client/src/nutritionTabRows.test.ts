import type {NutritionInfo} from '@eciperay/types';

import {
  netCarbsG,
  nutritionFacts,
  nutritionTabRows,
} from './nutritionTabRows.js';

const baseNutrition = (): NutritionInfo => ({
  servings: 4,
  calories: 400,
  proteinG: 20,
  carbsG: 40,
  fatG: 10,
  fiberG: null,
  sugarG: null,
  sodiumMg: null,
  preparedWeightG: 800,
  disclaimer: '',
  satietyScore: 65,
  status: 'ready',
});

describe('nutritionTabRows', () => {
  test('includes core rows and omits null optionals', () => {
    const rows = nutritionTabRows(baseNutrition());
    expect(rows.map(row => row.label)).toEqual([
      'Satiety score',
      'Calories',
      'Protein',
      'Carbs',
      'Fat',
      'Prepared weight (recipe)',
    ]);
  });

  test('renders net carbs after carbs when fiber is present', () => {
    const rows = nutritionTabRows({...baseNutrition(), fiberG: 5});
    const labels = rows.map(row => row.label);
    expect(labels.indexOf('Net carbs')).toBe(labels.indexOf('Carbs') + 1);
    expect(rows.find(row => row.label === 'Net carbs')).toEqual({
      label: 'Net carbs',
      value: 35,
      unit: 'g',
    });
  });

  test('netCarbsG is null when carbs or fiber is missing', () => {
    expect(netCarbsG({carbsG: 40, fiberG: 5})).toBe(35);
    expect(netCarbsG({carbsG: 40, fiberG: null})).toBeNull();
    expect(netCarbsG({carbsG: null, fiberG: 5})).toBeNull();
    expect(netCarbsG({carbsG: 40, fiberG: undefined})).toBeNull();
  });

  test('includes optional fiber sugar and sodium when present', () => {
    const rows = nutritionTabRows({
      ...baseNutrition(),
      fiberG: 5,
      sugarG: 3,
      sodiumMg: 200,
    });
    expect(rows.map(row => row.label)).toContain('Fiber');
    expect(rows.map(row => row.label)).toContain('Sugar');
    expect(rows.map(row => row.label)).toContain('Sodium');
  });
});

describe('nutritionFacts', () => {
  test('builds the DS label facts from per-serving nutrition', () => {
    const facts = nutritionFacts({
      ...baseNutrition(),
      fiberG: 5,
      sugarG: 3,
      sodiumMg: 230,
    });
    expect(facts.servingSizeLabel).toBe('1 serving (200g)');
    expect(facts.servingsPerContainerLabel).toBe(
      'about 4 servings per container',
    );
    expect(facts.caloriesLabel).toBe('400');
    expect(facts.nutrients).toEqual([
      {kind: 'totalFat', amountLabel: '10g', dailyValueLabel: '13%'},
      {kind: 'sodium', amountLabel: '230mg', dailyValueLabel: '10%'},
      {kind: 'totalCarbohydrate', amountLabel: '40g', dailyValueLabel: '15%'},
      {kind: 'dietaryFiber', amountLabel: '5g', dailyValueLabel: '18%'},
      {kind: 'totalSugars', amountLabel: '3g'},
      {kind: 'netCarbs', amountLabel: '35g'},
      {kind: 'protein', amountLabel: '20g', dailyValueLabel: '40%'},
    ]);
  });

  test('omits unknown nutrients and net carbs without fiber', () => {
    const facts = nutritionFacts(baseNutrition());
    expect(facts.nutrients.map(fact => fact.kind)).toEqual([
      'totalFat',
      'totalCarbohydrate',
      'protein',
    ]);
  });

  test('renders zero net carbs when fiber equals carbs', () => {
    const facts = nutritionFacts({
      ...baseNutrition(),
      carbsG: 5,
      fiberG: 5,
    });
    expect(facts.nutrients).toContainEqual({
      kind: 'netCarbs',
      amountLabel: '0g',
    });
  });

  test('rounds net carbs to one decimal instead of leaking float artifacts', () => {
    const facts = nutritionFacts({
      ...baseNutrition(),
      carbsG: 14.2,
      fiberG: 2.4,
    });
    expect(facts.nutrients).toContainEqual({
      kind: 'netCarbs',
      amountLabel: '11.8g',
    });
  });
});

describe('nutritionFacts without a usable per-serving weight (#779 coverage)', () => {
  test('zero servings yields the plain serving label and no container label', () => {
    const facts = nutritionFacts({...baseNutrition(), servings: 0});
    expect(facts.servingSizeLabel).toBe('1 serving');
    expect(facts.servingsPerContainerLabel).toBeUndefined();
  });

  test('zero prepared weight yields the plain serving label but keeps the container label', () => {
    const facts = nutritionFacts({...baseNutrition(), preparedWeightG: 0});
    expect(facts.servingSizeLabel).toBe('1 serving');
    expect(facts.servingsPerContainerLabel).toBe(
      'about 4 servings per container',
    );
  });

  test('a single serving uses the singular container label', () => {
    const facts = nutritionFacts({
      ...baseNutrition(),
      servings: 1,
      preparedWeightG: 250,
    });
    expect(facts.servingSizeLabel).toBe('1 serving (250g)');
    expect(facts.servingsPerContainerLabel).toBe(
      'about 1 serving per container',
    );
  });
});
