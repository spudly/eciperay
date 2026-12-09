import type {MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {
  groupMealPlanEntriesByDay,
  type MealPlanDayGroup,
} from './mealPlanDayGroups.js';
import {buildMealPlanDayTotals} from './mealPlanDayTotals.js';
import {mealPlanDayLabel} from './mealPlanWeek.js';

/**
 * Month-view model for a meal plan (DS #954, #646 tranche 3): host side
 * of the DS MealPlanDetailPage `monthView` prop. The host owns the model
 * and all date math: a `label` plus Sunday-first `weeks` of day cells
 * reusing the week view's day model. The page renders the weeks as a
 * 7-column grid, truncates titles at its fixed limit, and routes day
 * selection via `onFocusedDayChange`; month navigation is host-owned
 * via `onMonthChange`. Weeks pad to Sunday/Saturday (4-6 rows); padding
 * days are real cells carrying any entries dated on them.
 */

/** A displayed month, identified by its year and 1-based month. */
export type MealPlanMonthRef = {
  year: number;
  /** 1 (January) through 12 (December). */
  month: number;
};

const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const DAY_MS = 86_400_000;

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** Format a UTC timestamp as a `YYYY-MM-DD` day string. */
const toDayString = (timeMs: number): string =>
  new Date(timeMs).toISOString().slice(0, 10);

/** The month containing a `YYYY-MM-DD` day. */
export const mealPlanMonthForDay = (day: string): MealPlanMonthRef => ({
  year: Number(day.slice(0, 4)),
  month: Number(day.slice(5, 7)),
});

/**
 * The month `delta` months from `ref` (negative for previous) —
 * the host's `onMonthChange` handler shifts its displayed month
 * with this and rebuilds the month view.
 */
export const shiftMealPlanMonth = (
  ref: MealPlanMonthRef,
  delta: number,
): MealPlanMonthRef => {
  const total = ref.year * 12 + (ref.month - 1) + delta;
  return {year: Math.floor(total / 12), month: (total % 12) + 1};
};

/** The month's heading, pre-composed for the DS page (e.g. "October 2026"). */
export const mealPlanMonthLabel = (ref: MealPlanMonthRef): string =>
  `${MONTH_LABELS[ref.month - 1] ?? ''} ${ref.year}`;

/**
 * The DS month view's view-model for a plan and displayed month. Returns
 * null exactly when the week builder does (no day anchor, or an undated
 * entry with no `startsOn`), since a grid then would hide entries; hosts
 * omit `monthView` on null. Grouped days stay reachable via day-group
 * lookup by date, in plan order, with per-day totals.
 */
const canBuildMonthView = (
  plan: MealPlanDetail,
  groupCount: number,
): boolean =>
  groupCount > 0 &&
  // Same guard as the week builder: an undated entry in a plan
  // with no startsOn anchor can never be grouped; returning a
  // month view would hide it from the grid.
  !plan.entries.some(entry => !entry.day && !plan.startsOn);

export const buildMealPlanMonthView = <TEntry>(
  plan: MealPlanDetail,
  mapEntry: (entry: MealPlanEntry) => TEntry,
  displayedMonth: MealPlanMonthRef,
): {
  label: string;
  weeks: {
    id: string;
    label: string;
    dateLabel: string;
    entries: TEntry[];
    dailyTotals: {label: string; valueLabel: string}[];
    satietyLabel?: string;
  }[][];
} | null => {
  const groups = groupMealPlanEntriesByDay(plan);
  if (!canBuildMonthView(plan, groups.length)) {
    return null;
  }
  const groupByDay = new Map<string, MealPlanDayGroup>(
    groups.map(group => [group.day, group]),
  );
  const {gridStartMs, weekCount} = mealPlanMonthGrid(displayedMonth);
  return {
    label: mealPlanMonthLabel(displayedMonth),
    weeks: buildMonthWeeks(gridStartMs, weekCount, groupByDay, mapEntry),
  };
};

const buildMonthWeeks = <TEntry>(
  gridStartMs: number,
  weekCount: number,
  groupByDay: Map<string, MealPlanDayGroup>,
  mapEntry: (entry: MealPlanEntry) => TEntry,
) =>
  Array.from({length: weekCount}, (_, weekIndex) =>
    Array.from({length: 7}, (_, weekdayIndex) =>
      buildMonthDay(
        toDayString(gridStartMs + (weekIndex * 7 + weekdayIndex) * DAY_MS),
        groupByDay,
        mapEntry,
      ),
    ),
  );

const mealPlanMonthGrid = (
  displayedMonth: MealPlanMonthRef,
): {gridStartMs: number; weekCount: number} => {
  const firstOfMonthMs = Date.parse(
    `${displayedMonth.year}-${pad2(displayedMonth.month)}-01T00:00:00.000Z`,
  );
  const firstWeekday = new Date(firstOfMonthMs).getUTCDay();
  const gridStartMs = firstOfMonthMs - firstWeekday * DAY_MS;
  const nextMonth = shiftMealPlanMonth(displayedMonth, 1);
  const daysInMonth = Math.round(
    (Date.parse(
      `${nextMonth.year}-${pad2(nextMonth.month)}-01T00:00:00.000Z`,
    ) -
      firstOfMonthMs) /
      DAY_MS,
  );
  const weekCount = Math.ceil((firstWeekday + daysInMonth) / 7);
  return {gridStartMs, weekCount};
};

const buildMonthDay = <TEntry>(
  day: string,
  groupByDay: Map<string, MealPlanDayGroup>,
  mapEntry: (entry: MealPlanEntry) => TEntry,
) => {
  const group = groupByDay.get(day);
  return {
    id: day,
    label: mealPlanDayLabel(day),
    dateLabel: day,
    entries: group ? group.entries.map(mapEntry) : [],
    ...buildMealPlanDayTotals(group ?? {day, entries: [], totals: null}),
  };
};
