import type {MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {groupMealPlanEntriesByDay} from './mealPlanDayGroups.js';

const recipeEntry = (
  id: string,
  sortOrder: number,
  day: string,
): MealPlanEntry => ({
  type: 'recipe',
  id,
  recipeId: `r-${id}`,
  sortOrder,
  quantity: 1,
  day,
  servingsToCook: 2,
  servingsToEat: 1,
  title: `Recipe ${id}`,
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
});

const plan = (entries: MealPlanEntry[]): MealPlanDetail => ({
  id: 'p1',
  userId: 'u1',
  title: 'Week',
  notes: null,
  startsOn: null,
  endsOn: null,
  entryCount: entries.length,
  nutrition: null,
  goalProgress: null,
  createdAt: '2026-11-15T00:00:00.000Z',
  updatedAt: '2026-11-15T00:00:00.000Z',
  entries,
});

describe('groupMealPlanEntriesByDay day ordering', () => {
  test('sorts groups ascending when entries arrive in reverse day order', () => {
    const groups = groupMealPlanEntriesByDay(
      plan([
        recipeEntry('e3', 0, '2026-11-18'),
        recipeEntry('e2', 1, '2026-11-17'),
        recipeEntry('e1', 2, '2026-11-16'),
      ]),
    );

    expect(groups.map(group => group.day)).toEqual([
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
    ]);
    expect(groups.map(group => group.entries[0]?.id)).toEqual([
      'e1',
      'e2',
      'e3',
    ]);
  });

  test('keeps groups in order when entries already arrive ascending', () => {
    const groups = groupMealPlanEntriesByDay(
      plan([
        recipeEntry('e1', 0, '2026-11-16'),
        recipeEntry('e2', 1, '2026-11-17'),
        recipeEntry('e3', 2, '2026-11-18'),
      ]),
    );

    expect(groups.map(group => group.day)).toEqual([
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
    ]);
  });

  test('sorts a partially ordered set of days', () => {
    const groups = groupMealPlanEntriesByDay(
      plan([
        recipeEntry('e2', 0, '2026-11-17'),
        recipeEntry('e1', 1, '2026-11-16'),
        recipeEntry('e3', 2, '2026-11-18'),
        recipeEntry('e0', 3, '2026-11-15'),
      ]),
    );

    expect(groups.map(group => group.day)).toEqual([
      '2026-11-15',
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
    ]);
  });

  test('a single dated entry produces a single group', () => {
    const groups = groupMealPlanEntriesByDay(
      plan([recipeEntry('e1', 0, '2026-11-16')]),
    );

    expect(groups).toHaveLength(1);
    expect(groups[0]?.day).toBe('2026-11-16');
  });
});
