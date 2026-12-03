import React from 'react';
import {act, fireEvent, waitFor} from '@testing-library/react-native';

import {recipeListInfiniteQueryOptions} from '@eciperay/client';

import {makeRecipeDetail} from '../__tests__/fixtures/recipe';
import {
  makeQueryClient,
  makeStackProps,
  renderWithProviders,
} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import type {MealsStackParamList} from '../navigation/types';

import {MealEditScreen} from './MealEditScreen';

jest.mock('../lib/api');

const mockListRecipes = eciperay.recipes.list as jest.Mock;
const mockGetMeal = eciperay.meals.get as jest.Mock;
const mockCreate = eciperay.meals.create as jest.Mock;
const mockPut = eciperay.meals.put as jest.Mock;
const mockReplace = jest.fn();
const mealId = '00000000-0000-4000-8000-000000000001';
const recipe = makeRecipeDetail({title: 'Pasta'});

const createProps = (params: MealsStackParamList['MealEdit']) =>
  makeStackProps<MealsStackParamList, 'MealEdit'>('MealEdit', params, {
    replace: mockReplace,
  });

// The picker is a search autocomplete (#359): results only appear after
// typing in the search field and the debounced server search returning.
type Rendered = Awaited<ReturnType<typeof renderWithProviders>>;
const searchForRecipe = async (
  rendered: Rendered,
  text = 'Pasta',
): Promise<void> => {
  await fireEvent.changeText(
    rendered.getByPlaceholderText('Search recipes…'),
    text,
  );
  await rendered.findByText('Pasta', {}, {timeout: 5000});
};

describe('MealEditScreen', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockListRecipes.mockResolvedValue([recipe]);
    mockCreate.mockResolvedValue({
      id: mealId,
      userId: 'user-uuid-1',
      title: 'Dinner',
      notes: null,
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      members: [],
    });
    mockPut.mockResolvedValue({
      id: mealId,
      userId: 'user-uuid-1',
      title: 'Updated',
      notes: 'Notes',
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      members: [],
    });
  });

  test('renders picker results when the list cache holds infinite-query data', async () => {
    // Regression (#171): same cache-shape collision as MealPlanEditScreen —
    // the search query must not read the infinite list's cached shape.
    const client = makeQueryClient();
    client.setQueryData(
      recipeListInfiniteQueryOptions(params => eciperay.recipes.list(params), {})
        .queryKey,
      {pages: [[recipe]], pageParams: [0]},
    );
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
      client,
    );
    await searchForRecipe(rendered);
    expect(rendered.getByText('Pasta')).toBeTruthy();
  });

  test('surfaces a recipe search failure instead of no matches', async () => {
    mockListRecipes.mockRejectedValue(new Error('boom'));
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Search recipes…'),
      'Pasta',
    );
    expect(
      await rendered.findByText(
        'Could not load recipes: boom',
        {},
        {timeout: 5000},
      ),
    ).toBeTruthy();
    expect(rendered.queryByText('Pasta')).toBeNull();
  });

  test('surfaces a recipe search failure from the en-XA catalog (#465)', async () => {
    mockListRecipes.mockRejectedValue(new Error('boom'));
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
      {locale: 'en-XA'},
    );
    await fireEvent.changeText(
      rendered.getByPlaceholderText(/Search recipes/),
      'Pasta',
    );
    expect(
      await rendered.findByText(
        'Could not load recipes: boom~',
        {},
        {timeout: 5000},
      ),
    ).toBeTruthy();
  });

  test('a failed meal load shows the en-XA catalog error (#465)', async () => {
    mockGetMeal.mockRejectedValue(new Error('boom'));
    const client = makeQueryClient();
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({mealId})} />,
      client,
      {locale: 'en-XA'},
    );
    expect(
      await rendered.findByText('Could not load this meal: boom~'),
    ).toBeTruthy();
    await fireEvent.press(rendered.getByText(/Save meal/));
    expect(mockPut).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
    // Recovery: the next fetch succeeds, the (derived, not stored) load
    // error disappears while the screen stays mounted, and Save can
    // update the loaded meal. Storing the load error in formError would
    // freeze it past this refetch and fail the disappearance assertion.
    mockGetMeal.mockResolvedValue({
      id: mealId,
      userId: 'user-uuid-1',
      title: 'Sunday Dinner',
      notes: 'Family night',
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      members: [
        {
          recipeId: recipe.id,
          sortOrder: 0,
          servingsToCook: 4,
          servingsToEat: 4,
          title: 'Pasta',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          satietyScore: null,
          nutritionStatus: null,
          calories: null,
          proteinG: null,
          carbsG: null,
          fatG: null,
        },
      ],
    });
    await act(async () => {
      await client.invalidateQueries();
    });
    expect(await rendered.findByDisplayValue('Sunday Dinner')).toBeTruthy();
    expect(rendered.queryByText('Could not load this meal: boom~')).toBeNull();
    await fireEvent.press(rendered.getByText(/Save meal/));
    await waitFor(() => {
      expect(mockPut).toHaveBeenCalledWith(mealId, expect.any(Object));
    });
  });

  test('renders new meal form', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    expect(await rendered.findByText('Meal')).toBeTruthy();
    expect(await rendered.findByText('Title')).toBeTruthy();
    // No library is listed before a search is typed.
    expect(rendered.queryByText('Pasta')).toBeNull();
    await searchForRecipe(rendered);
  });

  test('creates meal and navigates to detail', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await searchForRecipe(rendered);
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Dinner',
    );
    await fireEvent.press(rendered.getByText('Pasta'));
    await fireEvent.press(rendered.getByText('Save meal'));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith('MealDetail', {mealId});
    });
  });

  test('creates a meal with a direct ingredient and no recipe (#362)', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Shake only',
    );
    await fireEvent.press(rendered.getByText('Add ingredient'));
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Ingredient name'),
      'Protein shake',
    );
    await fireEvent.press(rendered.getByText('Save meal'));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Shake only',
          recipes: [],
          ingredients: [
            {
              name: 'Protein shake',
              quantity: null,
              unit: null,
              servingsToCook: 1,
              servingsToEat: 1,
            },
          ],
        }),
      );
    });
  });

  test('a failed meal load shows the error and blocks saving (#362)', async () => {
    mockGetMeal.mockRejectedValue(new Error('boom'));
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({mealId})} />,
    );
    expect(
      await rendered.findByText('Could not load this meal: boom'),
    ).toBeTruthy();
    await fireEvent.press(rendered.getByText('Save meal'));
    // The full-replace save must never fire over an unloaded meal —
    // it would wipe the stored recipes and direct ingredients.
    expect(mockPut).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('loads existing meal with null notes', async () => {
    mockGetMeal.mockResolvedValue({
      id: mealId,
      userId: 'user-uuid-1',
      title: 'Sunday Dinner',
      notes: null,
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      members: [
        {
          recipeId: recipe.id,
          sortOrder: 0,
          servingsToCook: 4,
          servingsToEat: 4,
          title: 'Pasta',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          satietyScore: null,
          nutritionStatus: null,
          calories: null,
          proteinG: null,
          carbsG: null,
          fatG: null,
        },
      ],
    });
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({mealId})} />,
    );
    expect(await rendered.findByDisplayValue('Sunday Dinner')).toBeTruthy();
    // The meal's recipe is already selected — its stepper renders without
    // any search.
    // @spudly/ui 11 renders separate cook and eat steppers (DS #659).
    expect(await rendered.findByText('Servings to cook · Pasta')).toBeTruthy();
    expect(await rendered.findByText('Servings to eat · Pasta')).toBeTruthy();
  });

  test('loads existing meal for edit', async () => {
    mockGetMeal.mockResolvedValue({
      id: mealId,
      userId: 'user-uuid-1',
      title: 'Sunday Dinner',
      notes: 'Family night',
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      members: [
        {
          recipeId: recipe.id,
          sortOrder: 0,
          servingsToCook: 4,
          servingsToEat: 4,
          title: 'Pasta',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          satietyScore: null,
          nutritionStatus: null,
          calories: null,
          proteinG: null,
          carbsG: null,
          fatG: null,
        },
      ],
    });
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({mealId})} />,
    );
    expect(await rendered.findByDisplayValue('Sunday Dinner')).toBeTruthy();
    await fireEvent.press(rendered.getByText('Save meal'));
    await waitFor(() => {
      expect(mockPut).toHaveBeenCalledWith(mealId, expect.any(Object));
    });
  });

  test('selects, adjusts servings, and removes recipes', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await searchForRecipe(rendered);
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Dinner',
    );
    await fireEvent.press(rendered.getByText('Pasta'));
    // Two steppers render now (cook and eat, DS #659): press the
    // first one's '+'.
    await fireEvent.press(rendered.getAllByText('+')[0]!);
    // DS 14: the selected recipe renders as an in-field chip
    // (DS #805) whose remove control is labelled for the item.
    await fireEvent.press(rendered.getByLabelText('Remove Pasta'));
    expect(rendered.queryByText('Servings to cook · Pasta')).toBeNull();
  });

  test('selecting the same recipe twice adds it once (#787 tranche C)', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await searchForRecipe(rendered);
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Dinner',
    );
    await fireEvent.press(rendered.getByText('Pasta'));
    // The result stays listed; pressing it again hits the
    // already-selected guard and must not duplicate the entry.
    await fireEvent.press(rendered.getByText('Pasta'));
    await fireEvent.press(rendered.getByText('Save meal'));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          recipes: [
            expect.objectContaining({recipeId: recipe.id}),
          ],
        }),
      );
    });
    const input = mockCreate.mock.calls[0][0] as {
      recipes: unknown[];
    };
    expect(input.recipes).toHaveLength(1);
  });

  test('adjusts servings to eat through its own stepper (#787 tranche C)', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await searchForRecipe(rendered);
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Dinner',
    );
    await fireEvent.press(rendered.getByText('Pasta'));
    // Two steppers render (cook first, eat second, DS #659): press the
    // eat stepper's '+' — cook stays at the recipe's 4 servings.
    await fireEvent.press(rendered.getAllByText('+')[1]!);
    await fireEvent.press(rendered.getByText('Save meal'));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          recipes: [
            expect.objectContaining({
              recipeId: recipe.id,
              servingsToCook: 4,
              servingsToEat: 5,
            }),
          ],
        }),
      );
    });
  });

  test('removes a direct ingredient before saving (#787 tranche C)', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Shake only',
    );
    await fireEvent.press(rendered.getByText('Add ingredient'));
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Ingredient name'),
      'Protein shake',
    );
    await fireEvent.press(rendered.getByText('Remove ingredient'));
    // The row is gone (an empty meal cannot be saved, so the removal
    // itself is the observable outcome here).
    expect(rendered.queryByPlaceholderText('Ingredient name')).toBeNull();
    expect(rendered.queryByText('Protein shake')).toBeNull();
  });

  test('renaming one of two ingredients leaves the other untouched (#787 tranche C)', async () => {
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Two ingredients',
    );
    await fireEvent.press(rendered.getByText('Add ingredient'));
    await fireEvent.press(rendered.getByText('Add ingredient'));
    const nameFields = rendered.getAllByPlaceholderText('Ingredient name');
    expect(nameFields).toHaveLength(2);
    await fireEvent.changeText(nameFields[0]!, 'First');
    await fireEvent.changeText(nameFields[1]!, 'Second');
    await fireEvent.press(rendered.getByText('Save meal'));
    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          ingredients: [
            expect.objectContaining({name: 'First'}),
            expect.objectContaining({name: 'Second'}),
          ],
        }),
      );
    });
  });

  test('shows save errors', async () => {
    mockCreate.mockRejectedValue(new Error('Save failed'));
    const rendered = await renderWithProviders(
      <MealEditScreen {...createProps({})} />,
    );
    await searchForRecipe(rendered);
    await fireEvent.changeText(
      rendered.getByPlaceholderText('Meal title'),
      'Dinner',
    );
    await fireEvent.press(rendered.getByText('Pasta'));
    await act(async () => {
      await fireEvent.press(rendered.getByText('Save meal'));
    });
    expect(await rendered.findByText('Save failed')).toBeTruthy();
  });
});
