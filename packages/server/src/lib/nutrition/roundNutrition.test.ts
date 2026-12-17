import {
  roundNutritionOneDecimal,
  roundNutritionValues,
  roundNutritionWhole,
} from './roundNutrition.js';

describe('roundNutrition (#1271)', () => {
  test('rounds whole-number fields like a nutrition label', () => {
    expect(roundNutritionWhole(35.3)).toBe(35);
    expect(roundNutritionWhole(67.446875)).toBe(67);
    expect(roundNutritionWhole(2008.954)).toBe(2009);
    expect(roundNutritionWhole(87.55)).toBe(88);
  });

  test('rounds macros to at most one decimal, tiny values to 0', () => {
    expect(roundNutritionOneDecimal(0.075)).toBe(0.1);
    expect(roundNutritionOneDecimal(0.000625)).toBe(0);
    expect(roundNutritionOneDecimal(16.54)).toBe(16.5);
    expect(roundNutritionOneDecimal(8.6)).toBe(8.6);
  });

  test('rounds a full value set and preserves nulls', () => {
    expect(
      roundNutritionValues({
        calories: 35.3,
        proteinG: 8.64,
        carbsG: 0.075,
        fatG: 0.000625,
        fiberG: null,
        sugarG: 2.449,
        sodiumMg: 67.446875,
        preparedWeightG: 2008.954,
      }),
    ).toEqual({
      calories: 35,
      proteinG: 8.6,
      carbsG: 0.1,
      fatG: 0,
      fiberG: null,
      sugarG: 2.4,
      sodiumMg: 67,
      preparedWeightG: 2009,
    });
  });
});
