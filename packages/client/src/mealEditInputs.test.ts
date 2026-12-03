import type {MealDetail, MealRecipeMember} from '@eciperay/types';

import {
  buildMealInputWithAddedRecipe,
  buildMealInputWithMemberServings,
  saveMealEdit,
} from './mealEditInputs.js';

const member = (
  overrides: Partial<MealRecipeMember>,
): MealRecipeMember => ({
  recipeId: 'r-1',
  sortOrder: 0,
  servingsToCook: 4,
  servingsToEat: 4,
  title: 'Roast',
  imageUrl: null,
  recipeServings: 4,
  accessLost: false,
  satietyScore: null,
  nutritionStatus: null,
  calories: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  ...overrides,
});

const meal = (): MealDetail => ({
  id: 'meal-1',
  userId: 'user-1',
  title: 'Sunday Dinner',
  notes: null,
  memberCount: 2,
  recipeCount: 2,
  nutrition: null,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-02T00:00:00.000Z',
  members: [
    member({recipeId: 'r-1', sortOrder: 0}),
    member({
      recipeId: 'r-2',
      sortOrder: 1,
      title: 'Salad',
      servingsToCook: 2,
      servingsToEat: 1,
    }),
  ],
  ingredients: [],
});

describe('buildMealInputWithMemberServings', () => {
  test('changes only the targeted member and leaves the others unchanged', () => {
    const input = buildMealInputWithMemberServings(meal(), 'r-1', {
      servingsToCook: 6,
      servingsToEat: 2,
    });

    expect(input.recipes).toEqual([
      {recipeId: 'r-1', servingsToCook: 6, servingsToEat: 2},
      {recipeId: 'r-2', servingsToCook: 2, servingsToEat: 1},
    ]);
  });
});

describe('buildMealInputWithAddedRecipe', () => {
  test('appends a new member with the given servings', () => {
    const input = buildMealInputWithAddedRecipe(meal(), 'r-3', {
      servingsToCook: 3,
      servingsToEat: 2,
    });

    expect(input.recipes).toEqual([
      {recipeId: 'r-1', servingsToCook: 4, servingsToEat: 4},
      {recipeId: 'r-2', servingsToCook: 2, servingsToEat: 1},
      {recipeId: 'r-3', servingsToCook: 3, servingsToEat: 2},
    ]);
  });
});

describe('saveMealEdit', () => {
  test('rethrows a non-conflict failure without refetching or retrying', async () => {
    const failure = Object.assign(new Error('server exploded'), {
      status: 500,
    });
    const put = jest.fn(() => Promise.reject(failure));
    const refetch = jest.fn(() => Promise.resolve(meal()));

    await expect(
      saveMealEdit({
        meal: meal(),
        buildInput: m => ({
          title: m.title,
          notes: m.notes,
          expectedUpdatedAt: m.updatedAt,
          recipes: [],
          ingredients: [],
        }),
        put,
        refetch,
      }),
    ).rejects.toBe(failure);

    expect(put).toHaveBeenCalledTimes(1);
    expect(refetch).not.toHaveBeenCalled();
  });

  test('rethrows a failure with no status at all without refetching', async () => {
    const failure = new Error('network down');
    const put = jest.fn(() => Promise.reject(failure));
    const refetch = jest.fn(() => Promise.resolve(meal()));

    await expect(
      saveMealEdit({
        meal: meal(),
        buildInput: m => ({
          title: m.title,
          notes: m.notes,
          expectedUpdatedAt: m.updatedAt,
          recipes: [],
          ingredients: [],
        }),
        put,
        refetch,
      }),
    ).rejects.toBe(failure);

    expect(refetch).not.toHaveBeenCalled();
  });
});
