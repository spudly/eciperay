import type {Meal, MealDetail, MealPlanDetail} from '@eciperay/types';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, waitFor} from '@testing-library/react-native';
import React from 'react';

import {makeRecipeDetail} from '../../__tests__/fixtures/recipe';
import {makeQueryClient, renderWithProviders} from '../../__tests__/testUtils';
import {eciperay} from '../../lib/api';

import {
  useMealPlanInlineEditing,
  type MealPlanInlineEditing,
} from './useMealPlanInlineEditing';

jest.mock('../../lib/api');

const mockMealsGet = eciperay.meals.get as jest.Mock;
const mockMealsList = eciperay.meals.list as jest.Mock;
const mockMealsPut = eciperay.meals.put as jest.Mock;
const mockPlanGet = eciperay.mealPlans.get as jest.Mock;
const mockPlanPut = eciperay.mealPlans.put as jest.Mock;
const mockRecipesList = eciperay.recipes.list as jest.Mock;

/**
 * The useMealPlanInlineEditing contract (#646 tranches 1+4;
 * coverage #787 tranche A): every DS intent becomes one plan or
 * meal edit through the API mocks, the picker state machine
 * (open / search / options / select / close), the move-picker
 * model, and the error surfacing. The hook is driven through a
 * probe that captures its return value, following the
 * useRecipeSharingProps test pattern.
 */

const makeMealDetail = (overrides: Partial<MealDetail> = {}): MealDetail => ({
  id: 'meal-1',
  userId: 'user-1',
  title: 'Sunday Dinner',
  notes: null,
  memberCount: 1,
  recipeCount: 1,
  nutrition: null,
  createdAt: '2026-10-18T00:00:00.000Z',
  updatedAt: '2026-10-18T00:00:00.000Z',
  members: [
    {
      recipeId: 'recipe-9',
      sortOrder: 0,
      servingsToCook: 4,
      servingsToEat: 4,
      title: 'Member Recipe',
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
  ingredients: [],
  ...overrides,
});

const makeMealSummary = (overrides: Partial<Meal> = {}): Meal => ({
  id: 'meal-1',
  userId: 'user-1',
  title: 'Sunday Dinner',
  notes: null,
  memberCount: 2,
  recipeCount: 1,
  nutrition: null,
  createdAt: '2026-10-18T00:00:00.000Z',
  updatedAt: '2026-10-18T00:00:00.000Z',
  ...overrides,
});

const makePlan = (overrides: Partial<MealPlanDetail> = {}): MealPlanDetail => ({
  id: 'plan-1',
  userId: 'user-1',
  title: 'This week',
  notes: null,
  startsOn: '2026-10-19',
  endsOn: '2026-10-20',
  entryCount: 3,
  nutrition: null,
  goalProgress: null,
  createdAt: '2026-10-18T00:00:00.000Z',
  updatedAt: '2026-10-18T00:00:00.000Z',
  entries: [
    {
      type: 'meal',
      id: 'entry-meal',
      mealId: 'meal-1',
      sortOrder: 0,
      quantity: 1,
      day: '2026-10-19',
      title: 'Sunday Dinner',
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
    },
    {
      type: 'recipe',
      id: 'entry-recipe',
      recipeId: 'recipe-1',
      sortOrder: 1,
      quantity: 1,
      day: '2026-10-20',
      servingsToCook: 4,
      servingsToEat: 4,
      title: 'Test Recipe',
      imageUrl: null,
      recipeServings: 4,
      accessLost: false,
      nutrition: null,
      satietyScore: null,
      nutritionStatus: null,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
    },
    {
      type: 'recipe',
      id: 'entry-recipe-undated',
      recipeId: 'recipe-2',
      sortOrder: 2,
      quantity: 1,
      day: null,
      servingsToCook: 2,
      servingsToEat: 2,
      title: 'Undated Recipe',
      imageUrl: null,
      recipeServings: 2,
      accessLost: false,
      nutrition: null,
      satietyScore: null,
      nutritionStatus: null,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
    },
  ],
  ...overrides,
});

const renderHookProbe = async (plan: MealPlanDetail = makePlan()) => {
  const queryClient: QueryClient = makeQueryClient();
  let captured: MealPlanInlineEditing | null = null;
  const Probe = () => {
    captured = useMealPlanInlineEditing(plan);
    return null;
  };
  await renderWithProviders(
    <QueryClientProvider client={queryClient}>
      <Probe />
    </QueryClientProvider>,
    queryClient,
  );
  const result = (): MealPlanInlineEditing => {
    if (!captured) {
      throw new Error('hook did not render');
    }
    return captured;
  };
  return {queryClient, result};
};

const MEAL_ENTRY = {
  id: 'meal:meal-1@2026-10-19',
  kind: 'meal' as const,
  targetId: 'meal-1',
  title: 'Sunday Dinner',
};
const RECIPE_ENTRY = {
  id: 'recipe:recipe-1@2026-10-20',
  kind: 'recipe' as const,
  targetId: 'recipe-1',
  title: 'Test Recipe',
};

describe('useMealPlanInlineEditing', () => {
  beforeEach(() => {
    mockMealsGet.mockResolvedValue(makeMealDetail());
    mockMealsList.mockResolvedValue([
      makeMealSummary(),
      makeMealSummary({id: 'meal-2', title: 'Taco Night', memberCount: 5, recipeCount: 2}),
    ]);
    mockMealsPut.mockResolvedValue(makeMealDetail());
    mockPlanGet.mockResolvedValue(makePlan());
    mockPlanPut.mockResolvedValue(makePlan());
    mockRecipesList.mockResolvedValue([
      makeRecipeDetail({id: 'recipe-5', title: 'Pasta Bake', servings: 3}),
    ]);
  });

  test('loads meal details and derives the move model', async () => {
    const {result} = await renderHookProbe();
    await waitFor(() => {
      expect(result().mealDetailsByMealId.get('meal-1')?.title).toBe(
        'Sunday Dinner',
      );
    });
    expect(mockMealsGet).toHaveBeenCalledWith('meal-1');
    // Days come from the grouped plan (the declared range fills both
    // days); entries are keyed by client key, and the undated entry
    // falls back to the first day.
    expect(result().moveDays).toEqual(['2026-10-19', '2026-10-20']);
    expect(result().moveEntries).toEqual([
      {clientKey: 'meal:meal-1@2026-10-19', title: 'Sunday Dinner', day: '2026-10-19'},
      {clientKey: 'recipe:recipe-1@2026-10-20', title: 'Test Recipe', day: '2026-10-20'},
      {clientKey: 'recipe:recipe-2@', title: 'Undated Recipe', day: '2026-10-19'},
    ]);
    expect(result().editingError).toBeNull();
    expect(result().focusedDayId).toBeNull();
    expect(result().picker).toBeNull();
    expect(result().isMovePickerOpen).toBe(false);
    expect(result().isSaving).toBe(false);
  });

  test('an undated plan with undated entries has no move days and null entry days', async () => {
    const plan = makePlan({
      startsOn: null,
      endsOn: null,
      entries: [
        {
          type: 'recipe',
          id: 'entry-recipe',
          recipeId: 'recipe-1',
          sortOrder: 0,
          quantity: 1,
          day: null,
          servingsToCook: 4,
          servingsToEat: 4,
          title: 'Test Recipe',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          nutrition: null,
          satietyScore: null,
          nutritionStatus: null,
          calories: null,
          proteinG: null,
          carbsG: null,
          fatG: null,
        },
      ],
    });
    const {result} = await renderHookProbe(plan);
    expect(result().moveDays).toEqual([]);
    expect(result().moveEntries).toEqual([
      {clientKey: 'recipe:recipe-1@', title: 'Test Recipe', day: null},
    ]);
    // No meal entries: no meal detail queries fire.
    expect(mockMealsGet).not.toHaveBeenCalled();
  });

  test('move picker opens, closes, and moving an entry saves the plan edit and closes', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().openMovePicker();
    });
    expect(result().isMovePickerOpen).toBe(true);
    await act(async () => {
      result().moveEntryToDay('recipe:recipe-1@2026-10-20', '2026-10-19');
    });
    expect(result().isMovePickerOpen).toBe(false);
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(1);
    });
    // The whole-plan PUT carries the entry on its new day.
    const input = mockPlanPut.mock.calls[0]?.[1] as {
      entries: {day: string | null}[];
    };
    expect(input.entries.map(entry => entry.day)).toContain('2026-10-19');
    await act(async () => {
      result().openMovePicker();
    });
    expect(result().isMovePickerOpen).toBe(true);
    await act(async () => {
      result().closeMovePicker();
    });
    expect(result().isMovePickerOpen).toBe(false);
  });

  test('plan edit handlers save through the plan PUT', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(1);
    });
    await act(async () => {
      result().handlers.onEntryQuantityChange(MEAL_ENTRY, 3);
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(2);
    });
    await act(async () => {
      result().handlers.onEntryServingsChange(RECIPE_ENTRY, {
        servingsToCook: 6,
        servingsToEat: 5,
      });
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(3);
    });
    expect(result().editingError).toBeNull();
  });

  test('a failed plan edit surfaces the error message', async () => {
    mockPlanPut.mockRejectedValue(new Error('plan save failed'));
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().editingError).toBe('plan save failed');
    });
  });

  test('a conflicting plan edit refetches, rebases, and succeeds', async () => {
    mockPlanPut
      .mockRejectedValueOnce(Object.assign(new Error('stale'), {status: 409}))
      .mockResolvedValue(makePlan());
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onEntryQuantityChange(MEAL_ENTRY, 2);
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(2);
    });
    expect(mockPlanGet).toHaveBeenCalledWith('plan-1');
    expect(result().editingError).toBeNull();
  });

  test('focused day changes are tracked', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onFocusedDayChange('2026-10-20');
    });
    expect(result().focusedDayId).toBe('2026-10-20');
    await act(async () => {
      result().handlers.onFocusedDayChange(null);
    });
    expect(result().focusedDayId).toBeNull();
  });

  test('member edits save through the meal PUT; members without a target are ignored', async () => {
    const {result} = await renderHookProbe();
    await waitFor(() => {
      expect(result().mealDetailsByMealId.get('meal-1')).toBeTruthy();
    });
    const member = {id: 'member-1', targetId: 'recipe-9', title: 'Member Recipe'};
    await act(async () => {
      result().handlers.onDeleteMember(MEAL_ENTRY, member);
    });
    await waitFor(() => {
      expect(mockMealsPut).toHaveBeenCalledTimes(1);
    });
    // The member is removed from the whole-object input.
    const deleteInput = mockMealsPut.mock.calls[0]?.[1] as {
      recipes: {recipeId: string}[];
    };
    expect(deleteInput.recipes).toEqual([]);

    await act(async () => {
      result().handlers.onMemberServingsChange(MEAL_ENTRY, member, {
        servingsToCook: 8,
        servingsToEat: 7,
      });
    });
    await waitFor(() => {
      expect(mockMealsPut).toHaveBeenCalledTimes(2);
    });
    const servingsInput = mockMealsPut.mock.calls[1]?.[1] as {
      recipes: {recipeId: string; servingsToCook: number; servingsToEat: number}[];
    };
    expect(servingsInput.recipes).toEqual([
      {recipeId: 'recipe-9', servingsToCook: 8, servingsToEat: 7},
    ]);

    // A member with no targetId cannot be addressed: no save fires.
    const anonymous = {id: 'member-x', title: 'Loose ingredient'};
    await act(async () => {
      result().handlers.onDeleteMember(MEAL_ENTRY, anonymous);
      result().handlers.onMemberServingsChange(MEAL_ENTRY, anonymous, {
        servingsToCook: 1,
        servingsToEat: 1,
      });
    });
    expect(mockMealsPut).toHaveBeenCalledTimes(2);
  });

  test('a conflicting meal edit refetches, rebuilds, and succeeds', async () => {
    mockMealsPut
      .mockRejectedValueOnce(Object.assign(new Error('stale'), {status: 409}))
      .mockResolvedValue(makeMealDetail());
    const {result} = await renderHookProbe();
    await waitFor(() => {
      expect(result().mealDetailsByMealId.get('meal-1')).toBeTruthy();
    });
    await act(async () => {
      result().handlers.onDeleteMember(MEAL_ENTRY, {
        id: 'member-1',
        targetId: 'recipe-9',
        title: 'Member Recipe',
      });
    });
    await waitFor(() => {
      expect(mockMealsPut).toHaveBeenCalledTimes(2);
    });
    expect(mockMealsGet).toHaveBeenCalledWith('meal-1');
    expect(result().editingError).toBeNull();
  });

  test('a failed meal edit surfaces the error message', async () => {
    mockMealsPut.mockRejectedValue(new Error('meal save failed'));
    const {result} = await renderHookProbe();
    await waitFor(() => {
      expect(result().mealDetailsByMealId.get('meal-1')).toBeTruthy();
    });
    await act(async () => {
      result().handlers.onDeleteMember(MEAL_ENTRY, {
        id: 'member-1',
        targetId: 'recipe-9',
        title: 'Member Recipe',
      });
    });
    await waitFor(() => {
      expect(result().editingError).toBe('meal save failed');
    });
  });

  test('a meal edit for a meal that never loaded surfaces the loading error', async () => {
    mockMealsGet.mockRejectedValue(new Error('not found'));
    const {result} = await renderHookProbe();
    await waitFor(() => {
      expect(result().mealDetailsByMealId.get('meal-1')).toBeUndefined();
    });
    await act(async () => {
      result().handlers.onDeleteMember(MEAL_ENTRY, {
        id: 'member-1',
        targetId: 'recipe-9',
        title: 'Member Recipe',
      });
    });
    await waitFor(() => {
      expect(result().editingError).toBe('Meal is still loading');
    });
    expect(mockMealsPut).not.toHaveBeenCalled();
  });

  test('meal picker: opens with reset search, lists meals, filters, and adds the picked meal', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().setSearchText('leftover');
    });
    expect(result().searchText).toBe('leftover');
    await act(async () => {
      result().handlers.onAddMealToDay({id: '2026-10-20'});
    });
    expect(result().picker).toEqual({kind: 'meal', day: '2026-10-20'});
    expect(result().searchText).toBe('');
    // The meals list loads and every meal is offered unfiltered.
    await waitFor(() => {
      expect(result().pickerOptions).toEqual([
        {kind: 'meal', id: 'meal-1', title: 'Sunday Dinner'},
        {kind: 'meal', id: 'meal-2', title: 'Taco Night'},
      ]);
    });
    expect(result().isSearching).toBe(false);
    // Client-side filter: only the matching meal remains.
    await act(async () => {
      result().setSearchText('taco');
    });
    expect(result().pickerOptions).toEqual([
      {kind: 'meal', id: 'meal-2', title: 'Taco Night'},
    ]);
    await act(async () => {
      result().selectPickerOption({kind: 'meal', id: 'meal-2', title: 'Taco Night'});
    });
    expect(result().picker).toBeNull();
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(1);
    });
    // The PUT input's added entry is the picked meal on the target
    // day (the input shape keys entries by mealId/recipeId).
    const input = mockPlanPut.mock.calls[0]?.[1] as {
      entries: Record<string, unknown>[];
    };
    expect(input.entries).toHaveLength(4);
    expect(input.entries[3]).toMatchObject({
      mealId: 'meal-2',
      day: '2026-10-20',
    });
  });

  test('meal picker: picking an unknown meal id adds it with zero counts', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onAddMealToDay({id: '2026-10-19'});
    });
    await waitFor(() => {
      expect(result().pickerOptions.length).toBeGreaterThan(0);
    });
    await act(async () => {
      result().selectPickerOption({kind: 'meal', id: 'meal-ghost', title: 'Ghost Meal'});
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(1);
    });
    const input = mockPlanPut.mock.calls[0]?.[1] as {
      entries: Record<string, unknown>[];
    };
    expect(input.entries[3]).toMatchObject({
      mealId: 'meal-ghost',
      day: '2026-10-19',
    });
  });

  test('recipe picker: debounced search drives options and picking adds the recipe with its servings', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onAddRecipeToDay({id: '2026-10-19'});
    });
    expect(result().picker).toEqual({kind: 'recipe', day: '2026-10-19'});
    // No search text yet: the recipe query stays disabled.
    expect(result().pickerOptions).toEqual([]);
    expect(mockRecipesList).not.toHaveBeenCalled();
    await act(async () => {
      result().setSearchText('pasta');
    });
    // The search is debounced (300 ms): let it settle, then the
    // server search runs and its results become the options.
    await act(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 400);
      });
    });
    await waitFor(() => {
      expect(mockRecipesList).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(result().pickerOptions).toEqual([
        {kind: 'recipe', id: 'recipe-5', title: 'Pasta Bake', servings: 3},
      ]);
    });
    await act(async () => {
      result().selectPickerOption({
        kind: 'recipe',
        id: 'recipe-5',
        title: 'Pasta Bake',
        servings: 3,
      });
    });
    expect(result().picker).toBeNull();
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(1);
    });
    const input = mockPlanPut.mock.calls[0]?.[1] as {
      entries: Record<string, unknown>[];
    };
    expect(input.entries[3]).toMatchObject({
      recipeId: 'recipe-5',
      day: '2026-10-19',
      servingsToCook: 3,
      servingsToEat: 3,
    });
  });

  test('recipe picker: picking a recipe without servings defaults to one serving', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onAddRecipeToDay({id: '2026-10-20'});
    });
    await act(async () => {
      result().selectPickerOption({kind: 'recipe', id: 'recipe-7', title: 'Soup'});
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(1);
    });
    const input = mockPlanPut.mock.calls[0]?.[1] as {
      entries: Record<string, unknown>[];
    };
    expect(input.entries[3]).toMatchObject({
      recipeId: 'recipe-7',
      servingsToCook: 1,
      servingsToEat: 1,
    });
  });

  test('recipe-to-meal picker: picking a recipe saves it into the meal', async () => {
    const {result} = await renderHookProbe();
    await waitFor(() => {
      expect(result().mealDetailsByMealId.get('meal-1')).toBeTruthy();
    });
    await act(async () => {
      result().setSearchText('leftover');
      result().handlers.onAddRecipeToMeal(MEAL_ENTRY);
    });
    expect(result().picker).toEqual({
      kind: 'recipeToMeal',
      mealId: 'meal-1',
      mealTitle: 'Sunday Dinner',
    });
    expect(result().searchText).toBe('');
    await act(async () => {
      result().selectPickerOption({
        kind: 'recipe',
        id: 'recipe-5',
        title: 'Pasta Bake',
        servings: 2,
      });
    });
    expect(result().picker).toBeNull();
    await waitFor(() => {
      expect(mockMealsPut).toHaveBeenCalledTimes(1);
    });
    const input = mockMealsPut.mock.calls[0]?.[1] as {
      recipes: {recipeId: string; servingsToCook: number; servingsToEat: number}[];
    };
    expect(input.recipes).toContainEqual({
      recipeId: 'recipe-5',
      servingsToCook: 2,
      servingsToEat: 2,
    });
  });

  test('recipe-to-meal picker: a recipe without servings defaults to one serving', async () => {
    const {result} = await renderHookProbe();
    await waitFor(() => {
      expect(result().mealDetailsByMealId.get('meal-1')).toBeTruthy();
    });
    await act(async () => {
      result().handlers.onAddRecipeToMeal(MEAL_ENTRY);
    });
    await act(async () => {
      result().selectPickerOption({kind: 'recipe', id: 'recipe-8', title: 'Salad'});
    });
    await waitFor(() => {
      expect(mockMealsPut).toHaveBeenCalledTimes(1);
    });
    const input = mockMealsPut.mock.calls[0]?.[1] as {
      recipes: {recipeId: string; servingsToCook: number; servingsToEat: number}[];
    };
    expect(input.recipes).toContainEqual({
      recipeId: 'recipe-8',
      servingsToCook: 1,
      servingsToEat: 1,
    });
  });

  test('selecting with no picker open is a no-op, and a mismatched option kind only closes the picker', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().selectPickerOption({kind: 'meal', id: 'meal-1', title: 'Sunday Dinner'});
    });
    expect(mockPlanPut).not.toHaveBeenCalled();
    expect(mockMealsPut).not.toHaveBeenCalled();

    await act(async () => {
      result().handlers.onAddMealToDay({id: '2026-10-19'});
    });
    expect(result().picker).not.toBeNull();
    // A recipe option in the meal picker matches no branch: nothing
    // is saved, but the picker still closes.
    await act(async () => {
      result().selectPickerOption({kind: 'recipe', id: 'recipe-1', title: 'Test Recipe'});
    });
    expect(result().picker).toBeNull();
    expect(mockPlanPut).not.toHaveBeenCalled();
    expect(mockMealsPut).not.toHaveBeenCalled();
  });

  test('a meal option in the recipe picker only closes the picker', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onAddRecipeToDay({id: '2026-10-19'});
    });
    await act(async () => {
      result().selectPickerOption({kind: 'meal', id: 'meal-1', title: 'Sunday Dinner'});
    });
    expect(result().picker).toBeNull();
    expect(mockPlanPut).not.toHaveBeenCalled();
    expect(mockMealsPut).not.toHaveBeenCalled();
  });

  test('a meal option in the recipe-to-meal picker only closes the picker', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onAddRecipeToMeal(MEAL_ENTRY);
    });
    await act(async () => {
      result().selectPickerOption({kind: 'meal', id: 'meal-2', title: 'Taco Night'});
    });
    expect(result().picker).toBeNull();
    expect(mockPlanPut).not.toHaveBeenCalled();
    expect(mockMealsPut).not.toHaveBeenCalled();
  });

  test('closePicker dismisses an open picker without saving', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onAddRecipeToDay({id: '2026-10-19'});
    });
    expect(result().picker).not.toBeNull();
    await act(async () => {
      result().closePicker();
    });
    expect(result().picker).toBeNull();
    expect(mockPlanPut).not.toHaveBeenCalled();
  });

  test('undo (#777): a delete offers a pending undo, and Undo restores the prior entries', async () => {
    const {result} = await renderHookProbe();
    expect(result().pendingUndo).toBeNull();
    // Undo with nothing pending is a no-op.
    await act(async () => {
      result().undoLastEdit();
    });
    expect(mockPlanPut).not.toHaveBeenCalled();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().pendingUndo?.message).toBe('Deleted “Test Recipe”');
    });
    expect(result().pendingUndo?.entries.map(entry => entry.id)).toEqual([
      'entry-meal',
      'entry-recipe',
      'entry-recipe-undated',
    ]);
    await act(async () => {
      result().undoLastEdit();
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(2);
    });
    // The undo PUT restores the deleted entry in its prior place.
    const undoInput = mockPlanPut.mock.calls[1]?.[1] as {
      entries: {recipeId?: string; mealId?: string}[];
    };
    expect(undoInput.entries.map(entry => entry.recipeId ?? entry.mealId)).toEqual([
      'meal-1',
      'recipe-1',
      'recipe-2',
    ]);
    await waitFor(() => {
      expect(result().pendingUndo).toBeNull();
    });
  });

  test('undo (#777): a move offers an undo, a second mutation replaces it, and dismiss clears it', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().moveEntryToDay('recipe:recipe-1@2026-10-20', '2026-10-19');
    });
    await waitFor(() => {
      expect(result().pendingUndo?.message).toBe('Moved “Test Recipe”');
    });
    await act(async () => {
      result().handlers.onDeleteEntry(MEAL_ENTRY);
    });
    await waitFor(() => {
      expect(result().pendingUndo?.message).toBe('Deleted “Sunday Dinner”');
    });
    await act(async () => {
      result().dismissUndo();
    });
    expect(result().pendingUndo).toBeNull();
  });

  test('undo (#777): a non-undoable edit clears a pending undo instead of leaving it stale', async () => {
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().pendingUndo).not.toBeNull();
    });
    await act(async () => {
      result().handlers.onEntryQuantityChange(MEAL_ENTRY, 3);
    });
    await waitFor(() => {
      expect(result().pendingUndo).toBeNull();
    });
  });

  test('undo (#777): a failed undo restore surfaces the error and keeps the pending undo', async () => {
    mockPlanPut
      .mockResolvedValueOnce(makePlan())
      .mockRejectedValueOnce(new Error('undo save failed'));
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().pendingUndo).not.toBeNull();
    });
    await act(async () => {
      result().undoLastEdit();
    });
    await waitFor(() => {
      expect(result().editingError).toBe('undo save failed');
    });
    expect(result().pendingUndo).not.toBeNull();
  });

  test('undo (#777): a 409 on the undo restore refetches the plan and retries the restore', async () => {
    mockPlanPut
      .mockResolvedValueOnce(makePlan())
      .mockRejectedValueOnce(
        Object.assign(new Error('conflict'), {status: 409}),
      )
      .mockResolvedValueOnce(makePlan());
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().pendingUndo).not.toBeNull();
    });
    await act(async () => {
      result().undoLastEdit();
    });
    await waitFor(() => {
      expect(mockPlanPut).toHaveBeenCalledTimes(3);
    });
    expect(mockPlanGet).toHaveBeenCalledWith('plan-1');
    await waitFor(() => {
      expect(result().pendingUndo).toBeNull();
    });
    expect(result().editingError).toBeNull();
  });

  test('undo (#777): a failed delete offers no undo', async () => {
    mockPlanPut.mockRejectedValue(new Error('plan save failed'));
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().editingError).toBe('plan save failed');
    });
    expect(result().pendingUndo).toBeNull();
  });

  test('isSaving is true while a plan edit is in flight', async () => {
    mockPlanPut.mockImplementation(
      () =>
        new Promise<MealPlanDetail>(() => {
          // Never settles: the mutation stays pending for this test.
        }),
    );
    const {result} = await renderHookProbe();
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().isSaving).toBe(true);
    });
  });
});
