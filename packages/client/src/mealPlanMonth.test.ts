import type {
  AggregatedNutrition,
  MealPlanDetail,
  MealPlanEntry,
} from '@eciperay/types';

import {
  buildMealPlanMonthView,
  mealPlanMonthForDay,
  mealPlanMonthLabel,
  shiftMealPlanMonth,
} from './mealPlanMonth.js';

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
  sortOrder: number,
  overrides: Partial<Extract<MealPlanEntry, {type: 'recipe'}>> = {},
): MealPlanEntry => ({
  type: 'recipe',
  id,
  recipeId: `r-${id}`,
  sortOrder,
  quantity: 1,
  day: null,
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

const plan = (overrides: Partial<MealPlanDetail> = {}): MealPlanDetail => ({
  id: 'p1',
  userId: 'u1',
  title: 'Week 3',
  notes: null,
  startsOn: '2026-11-16',
  endsOn: '2026-11-22',
  entryCount: 0,
  nutrition: null,
  goalProgress: null,
  createdAt: '2026-11-15T00:00:00.000Z',
  updatedAt: '2026-11-15T00:00:00.000Z',
  entries: [],
  ...overrides,
});

type MonthView = NonNullable<
  ReturnType<typeof buildMealPlanMonthView<MealPlanEntry>>
>;

const requireView = (view: MonthView | null): MonthView => {
  if (view === null) {
    throw new Error('expected a month view');
  }
  return view;
};

const flatDays = (view: MonthView) => view.weeks.flat();

describe('buildMealPlanMonthView (#646 tranche 3, DS #954)', () => {
  test('builds the displayed month as Sunday-first week rows with padding days', () => {
    // November 2026: Nov 1 is a Sunday and Nov 30 a Monday, so
    // the grid is five rows, Nov 1 – Dec 5 with no leading pad
    // and five trailing pad days.
    const view = buildMealPlanMonthView(
      plan({entries: [recipeEntry('e1', 0, {day: '2026-11-16'})]}),
      entry => entry,
      {year: 2026, month: 11},
    );
    expect(view?.label).toBe('November 2026');
    expect(view?.weeks).toHaveLength(5);
    expect(view?.weeks.every(week => week.length === 7)).toBe(true);
    const days = flatDays(requireView(view));
    expect(days[0]?.id).toBe('2026-11-01');
    expect(days[0]?.label).toBe('Sunday');
    expect(days.at(-1)?.id).toBe('2026-12-05');
  });

  test('places entries on their days, in plan order, with per-day totals', () => {
    const view = buildMealPlanMonthView(
      plan({
        entries: [
          recipeEntry('e2', 1, {day: '2026-11-16'}),
          recipeEntry('e1', 0, {day: '2026-11-16'}),
          recipeEntry('e3', 2, {day: '2026-11-22'}),
        ],
      }),
      entry => entry,
      {year: 2026, month: 11},
    );
    const days = flatDays(requireView(view));
    const nov16 = days.find(day => day.id === '2026-11-16');
    // Plan order is entry order (grouping preserves it), matching
    // the week builder.
    expect(nov16?.entries.map(entry => entry.id)).toEqual(['e2', 'e1']);
    expect(nov16?.dailyTotals[0]).toEqual({
      label: 'Calories',
      valueLabel: '1000 cal',
    });
    const nov17 = days.find(day => day.id === '2026-11-17');
    expect(nov17?.entries).toEqual([]);
    expect(nov17?.dailyTotals).toEqual([]);
  });

  test('carries the full entry list for an over-limit day — the DS page truncates the cell itself', () => {
    const entries = [0, 1, 2, 3, 4, 5].map(index =>
      recipeEntry(`e${index}`, index, {day: '2026-11-16'}),
    );
    const view = buildMealPlanMonthView(
      plan({entries}),
      entry => entry,
      {year: 2026, month: 11},
    );
    const nov16 = flatDays(requireView(view)).find(day => day.id === '2026-11-16');
    expect(nov16?.entries).toHaveLength(6);
  });

  test('entries dated on padding days of the displayed month still render', () => {
    // December 2026 starts on a Tuesday, so its grid pads back
    // to Sunday Nov 29: a plan entry dated Nov 30 is a leading
    // padding day of December's grid and must still render.
    const view = buildMealPlanMonthView(
      plan({
        startsOn: '2026-11-30',
        endsOn: '2026-12-06',
        entries: [recipeEntry('e1', 0, {day: '2026-11-30'})],
      }),
      entry => entry,
      {year: 2026, month: 12},
    );
    const days = flatDays(requireView(view));
    expect(days[0]?.id).toBe('2026-11-29');
    expect(days[1]?.id).toBe('2026-11-30');
    expect(days[1]?.entries.map(entry => entry.id)).toEqual(['e1']);
  });

  test('a month the plan does not touch renders empty, so month navigation can move freely', () => {
    const view = buildMealPlanMonthView(
      plan({entries: [recipeEntry('e1', 0, {day: '2026-11-16'})]}),
      entry => entry,
      {year: 2027, month: 1},
    );
    expect(view?.label).toBe('January 2027');
    expect(flatDays(requireView(view)).every(day => day.entries.length === 0)).toBe(true);
  });

  test('returns null when an undated entry has no startsOn anchor, so hosts render the complete flat list', () => {
    const view = buildMealPlanMonthView(
      plan({
        startsOn: null,
        endsOn: null,
        entries: [
          recipeEntry('e1', 0, {day: '2026-11-16'}),
          recipeEntry('e2', 1),
        ],
      }),
      entry => entry,
      {year: 2026, month: 11},
    );
    expect(view).toBeNull();
  });

  test('returns null for a plan with no day anchor at all', () => {
    const view = buildMealPlanMonthView(
      plan({startsOn: null, endsOn: null, entries: [recipeEntry('e1', 0)]}),
      entry => entry,
      {year: 2026, month: 11},
    );
    expect(view).toBeNull();
  });
});

describe('mealPlanMonth helpers', () => {
  test('mealPlanMonthForDay reads the year and month off a day string', () => {
    expect(mealPlanMonthForDay('2026-11-16')).toEqual({year: 2026, month: 11});
  });

  test('shiftMealPlanMonth crosses year boundaries in both directions', () => {
    expect(shiftMealPlanMonth({year: 2026, month: 12}, 1)).toEqual({
      year: 2027,
      month: 1,
    });
    expect(shiftMealPlanMonth({year: 2026, month: 1}, -1)).toEqual({
      year: 2025,
      month: 12,
    });
    expect(shiftMealPlanMonth({year: 2026, month: 11}, -1)).toEqual({
      year: 2026,
      month: 10,
    });
  });

  test('mealPlanMonthLabel composes the month heading', () => {
    expect(mealPlanMonthLabel({year: 2026, month: 10})).toBe('October 2026');
  });
});

describe('mealPlanMonthLabel out-of-range month (#779 coverage)', () => {
  test('an out-of-range month index yields a blank month name', () => {
    expect(mealPlanMonthLabel({year: 2026, month: 13})).toBe(' 2026');
    expect(mealPlanMonthLabel({year: 2026, month: 0})).toBe(' 2026');
  });
});
