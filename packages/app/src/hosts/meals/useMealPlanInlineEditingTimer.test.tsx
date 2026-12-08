import type {MealDetail, MealPlanDetail} from '@eciperay/types';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, waitFor} from '@testing-library/react-native';
import React from 'react';

import {makeQueryClient, renderWithProviders} from '../../__tests__/testUtils';
import {eciperay} from '../../lib/api';

import {
  UNDO_SNACKBAR_AUTO_DISMISS_MS,
  useMealPlanInlineEditing,
  type MealPlanInlineEditing,
} from './useMealPlanInlineEditing';

jest.mock('../../lib/api');

const mockMealsGet = eciperay.meals.get as jest.Mock;
const mockMealsList = eciperay.meals.list as jest.Mock;
const mockPlanGet = eciperay.mealPlans.get as jest.Mock;
const mockPlanPut = eciperay.mealPlans.put as jest.Mock;
const mockRecipesList = eciperay.recipes.list as jest.Mock;

/**
 * The pending-undo auto-dismiss contract (#777, tranche 1),
 * in its own file: fake timers and timer spies both fight
 * this harness's async render helper, so the test uses the
 * real clock — the hook dismisses a pending undo once the
 * snackbar window (UNDO_SNACKBAR_AUTO_DISMISS_MS, 8s; the
 * suite's test timeout is 15s) has elapsed. The DS Snackbar
 * runs no timer of its own; the pending-undo hook owns it.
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

const RECIPE_ENTRY = {
  id: 'recipe:recipe-1@2026-10-20',
  kind: 'recipe' as const,
  targetId: 'recipe-1',
  title: 'Test Recipe',
};

describe('useMealPlanInlineEditing auto-dismiss', () => {
  beforeEach(() => {
    mockMealsGet.mockResolvedValue(makeMealDetail());
    mockMealsList.mockResolvedValue([]);
    mockPlanGet.mockResolvedValue(makePlan());
    mockPlanPut.mockResolvedValue(makePlan());
    mockRecipesList.mockResolvedValue([]);
  });

  test('a pending undo auto-dismisses after the snackbar window', async () => {
    const queryClient: QueryClient = makeQueryClient();
    let captured: MealPlanInlineEditing | null = null;
    const Probe = () => {
      captured = useMealPlanInlineEditing(makePlan());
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
    await act(async () => {
      result().handlers.onDeleteEntry(RECIPE_ENTRY);
    });
    await waitFor(() => {
      expect(result().pendingUndo?.message).toBe('Deleted “Test Recipe”');
    });
    await waitFor(
      () => {
        expect(result().pendingUndo).toBeNull();
      },
      {timeout: UNDO_SNACKBAR_AUTO_DISMISS_MS + 4000, interval: 250},
    );
  });

  test('a replacement undo with an identical message restarts the auto-dismiss timer (#930)', async () => {
    const queryClient: QueryClient = makeQueryClient();
    let captured: MealPlanInlineEditing | null = null;
    const Probe = () => {
      captured = useMealPlanInlineEditing(makePlan());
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
    const setTimeoutSpy = jest.spyOn(globalThis, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(globalThis, 'clearTimeout');
    try {
      const autoDismissTimers = () =>
        setTimeoutSpy.mock.calls
          .map((call, index) => ({
            delay: call[1],
            result: setTimeoutSpy.mock.results[index]?.value as unknown,
          }))
          .filter(({delay}) => delay === UNDO_SNACKBAR_AUTO_DISMISS_MS);
      await act(async () => {
        result().moveEntryToDay('meal:meal-1@2026-10-19', '2026-10-20');
      });
      await waitFor(() => {
        expect(result().pendingUndo?.message).toBe('Moved \u201cSunday Dinner\u201d');
      });
      expect(autoDismissTimers()).toHaveLength(1);
      const firstTimer = autoDismissTimers()[0]!.result;
      // Move the same entry again: the replacement undo's message
      // is identical, so a message-keyed effect would not re-run.
      await act(async () => {
        result().moveEntryToDay('meal:meal-1@2026-10-19', '2026-10-19');
      });
      await waitFor(() => {
        expect(autoDismissTimers()).toHaveLength(2);
      });
      expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimer);
      expect(result().pendingUndo?.message).toBe(
        'Moved \u201cSunday Dinner\u201d',
      );
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
    }
  });
});
