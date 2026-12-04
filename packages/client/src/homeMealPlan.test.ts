import type {MealPlan, MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {
  homeTodaysMealPlanQueryOptions,
  mealPlanCoversDay,
  selectMealPlanForDay,
} from './homeMealPlan.js';

const makePlan = (overrides: Partial<MealPlan> = {}): MealPlan => ({
  id: 'p1',
  userId: 'u1',
  title: 'Week',
  notes: null,
  startsOn: null,
  endsOn: null,
  entryCount: 0,
  nutrition: null,
  goalProgress: null,
  createdAt: '2026-11-15T00:00:00.000Z',
  updatedAt: '2026-11-15T00:00:00.000Z',
  ...overrides,
});

const recipeEntry = (
  id: string,
  sortOrder: number,
  day: string | null,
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

const makeDetail = (
  plan: MealPlan,
  entries: MealPlanEntry[],
): MealPlanDetail => ({...plan, entryCount: entries.length, entries});

describe('mealPlanCoversDay', () => {
  test('an undated plan covers every day', () => {
    expect(mealPlanCoversDay(makePlan(), '2026-12-03')).toBe(true);
  });

  test('a ranged plan covers its bounds and nothing outside them', () => {
    const plan = makePlan({startsOn: '2026-12-01', endsOn: '2026-12-07'});
    expect(mealPlanCoversDay(plan, '2026-12-01')).toBe(true);
    expect(mealPlanCoversDay(plan, '2026-12-07')).toBe(true);
    expect(mealPlanCoversDay(plan, '2026-11-30')).toBe(false);
    expect(mealPlanCoversDay(plan, '2026-12-08')).toBe(false);
  });
});

describe('selectMealPlanForDay', () => {
  test('returns null when no plan covers the day', () => {
    const plan = makePlan({startsOn: '2026-12-01', endsOn: '2026-12-07'});
    expect(selectMealPlanForDay([plan], '2026-12-25')).toBeNull();
  });

  test('picks the most recently updated covering plan', () => {
    const older = makePlan({
      id: 'older',
      updatedAt: '2026-11-20T00:00:00.000Z',
    });
    const newer = makePlan({
      id: 'newer',
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    expect(selectMealPlanForDay([older, newer], '2026-12-03')?.id).toBe(
      'newer',
    );
  });
});

describe('homeTodaysMealPlanQueryOptions', () => {
  test('resolves null without loading a detail when nothing covers the day', async () => {
    const listMealPlans = jest
      .fn()
      .mockResolvedValue([
        makePlan({startsOn: '2026-12-01', endsOn: '2026-12-07'}),
      ]);
    const getMealPlan = jest.fn();
    const options = homeTodaysMealPlanQueryOptions(
      listMealPlans,
      getMealPlan,
      '2026-12-25',
    );

    expect(options.queryKey).toEqual(['mealPlans', 'home-today', '2026-12-25']);
    await expect(options.queryFn()).resolves.toBeNull();
    expect(getMealPlan).not.toHaveBeenCalled();
  });

  test("returns the covering plan's entries for the day only", async () => {
    const plan = makePlan({
      id: 'p9',
      startsOn: '2026-12-01',
      endsOn: '2026-12-07',
    });
    const detail = makeDetail(plan, [
      recipeEntry('e1', 0, '2026-12-03'),
      recipeEntry('e2', 1, '2026-12-04'),
      recipeEntry('e3', 2, '2026-12-03'),
    ]);
    const listMealPlans = jest.fn().mockResolvedValue([plan]);
    const getMealPlan = jest.fn().mockResolvedValue(detail);
    const options = homeTodaysMealPlanQueryOptions(
      listMealPlans,
      getMealPlan,
      '2026-12-03',
    );

    const result = await options.queryFn();
    expect(getMealPlan).toHaveBeenCalledWith('p9');
    expect(result?.plan.id).toBe('p9');
    expect(result?.entries.map(entry => entry.id)).toEqual(['e1', 'e3']);
  });

  test('returns the plan with no entries when an undated plan has no group for the day', async () => {
    const plan = makePlan({id: 'p10'});
    const detail = makeDetail(plan, [recipeEntry('e1', 0, '2026-12-02')]);
    const listMealPlans = jest.fn().mockResolvedValue([plan]);
    const getMealPlan = jest.fn().mockResolvedValue(detail);
    const options = homeTodaysMealPlanQueryOptions(
      listMealPlans,
      getMealPlan,
      '2026-12-05',
    );

    const result = await options.queryFn();
    expect(result?.plan.id).toBe('p10');
    expect(result?.entries).toEqual([]);
  });

  test('returns the plan with no entries when the day has none assigned', async () => {
    const plan = makePlan({
      id: 'p9',
      startsOn: '2026-12-01',
      endsOn: '2026-12-07',
    });
    const detail = makeDetail(plan, [recipeEntry('e1', 0, '2026-12-02')]);
    const listMealPlans = jest.fn().mockResolvedValue([plan]);
    const getMealPlan = jest.fn().mockResolvedValue(detail);
    const options = homeTodaysMealPlanQueryOptions(
      listMealPlans,
      getMealPlan,
      '2026-12-05',
    );

    const result = await options.queryFn();
    expect(result?.plan.id).toBe('p9');
    expect(result?.entries).toEqual([]);
  });
});
