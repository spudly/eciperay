import type {MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {
  groupMealPlanEntriesByDay,
  type MealPlanDayGroup,
} from './mealPlanDayGroups.js';
import {buildMealPlanDayTotals} from './mealPlanDayTotals.js';
import {mealPlanDayLabel} from './mealPlanWeek.js';

/**
 * Month-view model for a meal plan (DS #954, @spudly/ui 16 —
 * eciperay #646 tranche 3): the host side of the DS
 * MealPlanDetailPage `monthView` prop.
 *
 * The DS contract: the host owns the month model and ALL date
 * math — a pre-composed `label` plus ordered `weeks` of day
 * cells reusing the week view's day model (same id / label /
 * dateLabel / entries / totals shape as `buildMealPlanWeekView`,
 * built through the same day groups and the host's own entry
 * mapping, so one day model serves both views). The page renders
 * exactly the weeks supplied as a 7-column week-row grid,
 * truncates each cell's entry titles at its DS-fixed limit with
 * a "+N more" line, and routes a cell's day selection through
 * `onFocusedDayChange` into the day view. Month navigation is
 * host-owned too: the page only reports "previous" / "next"
 * through `onMonthChange`; the host shifts its displayed month
 * (see `shiftMealPlanMonth`) and rebuilds this model.
 *
 * Weeks are Sunday-first, matching the week builder's weekday
 * labels. The grid covers the whole displayed month: the first
 * week pads back to its Sunday and the last week pads forward
 * to its Saturday, so a month renders 4–6 full week rows.
 * Padding days are real day cells — they carry any plan entries
 * dated on them (a plan spanning a month boundary keeps those
 * entries visible) and render empty otherwise.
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
 * The DS month view's view-model for a plan and one displayed
 * month. Returns null in exactly the cases the week builder
 * does — the plan has no day anchor, or an undated entry has no
 * `startsOn` anchor to group under — because a month grid built
 * then would hide entries; hosts omit `monthView` on null and
 * the DS page falls back to its week grid / flat entry list.
 *
 * Every grouped day of the plan stays reachable: day cells are
 * looked up from the plan's day groups by date, so entries dated
 * inside the displayed month (or on its padding days) render in
 * their cells, in plan order, with their per-day totals.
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
