import {computePerIngredientNutrition} from './perIngredientNutrition.js';

describe('computePerIngredientNutrition (#1275)', () => {
  test('computes per-serving calories and net carbs from per-100g values', () => {
    // 1 large egg: count-unit gram weight 50g (#1276), USDA egg values.
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-egg',
          kind: 'ingredient',
          name: 'egg',
          quantity: 1,
          unit: null,
          caloriesKcal: 143,
          carbsG: 1.1,
          fiberG: 0,
        },
      ],
      1,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-egg', counted: true, calories: 72, netCarbsG: 0.6},
    ]);
  });

  test('divides by the recipe servings basis', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-flour',
          kind: 'ingredient',
          name: 'Flour',
          quantity: 200,
          unit: 'g',
          caloriesKcal: 364,
          carbsG: 76,
          fiberG: 3,
        },
      ],
      4,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-flour', counted: true, calories: 182, netCarbsG: 36.5},
    ]);
  });

  test('marks an unmatched ingredient not counted instead of 0', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-mystery',
          kind: 'ingredient',
          name: 'Mystery powder',
          quantity: 1,
          unit: 'tbsp',
          caloriesKcal: null,
          carbsG: null,
          fiberG: null,
        },
      ],
      2,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-mystery', counted: false, calories: null, netCarbsG: null},
    ]);
  });

  test('marks an ingredient with no gram conversion not counted', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-cloves',
          kind: 'ingredient',
          name: 'Garlic',
          quantity: 3,
          unit: 'cloves',
          caloriesKcal: 149,
          carbsG: 33,
          fiberG: 2,
        },
      ],
      2,
    );
    expect(rows[0]?.counted).toBe(false);
  });

  test('shows net carbs as unknown when fiber is unknown', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-oil',
          kind: 'ingredient',
          name: 'Olive oil',
          quantity: 1,
          unit: 'tbsp',
          caloriesKcal: 884,
          carbsG: 0,
          fiberG: null,
        },
      ],
      1,
    );
    expect(rows).toEqual([
      {ingredientId: 'i-oil', counted: true, calories: 133, netCarbsG: null},
    ]);
  });

  test('omits heading and component rows', () => {
    const rows = computePerIngredientNutrition(
      [
        {
          id: 'i-h',
          kind: 'heading',
          name: 'For the sauce',
          quantity: null,
          unit: null,
          caloriesKcal: null,
          carbsG: null,
          fiberG: null,
        },
        {
          id: 'i-r',
          kind: 'recipe',
          name: 'Ranch dressing',
          quantity: 1,
          unit: null,
          caloriesKcal: null,
          carbsG: null,
          fiberG: null,
        },
      ],
      2,
    );
    expect(rows).toEqual([]);
  });
});
