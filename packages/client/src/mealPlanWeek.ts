import type {MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {buildMealPlanDayTotals} from './mealPlanDayTotals.js';
import {groupMealPlanEntriesByDay} from './mealPlanDayGroups.js';

export type {MealPlanDayGroup} from './mealPlanDayGroups.js';
export {groupMealPlanEntriesByDay} from './mealPlanDayGroups.js';
export {buildMealPlanDayTotals} from './mealPlanDayTotals.js';

const WEEKDAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** The weekday heading for a `YYYY-MM-DD` day, e.g. "Monday". */
export const mealPlanDayLabel = (day: string): string => {
  const date = new Date(Date.parse(`${day}T00:00:00.000Z`));
  return WEEKDAY_LABELS[date.getUTCDay()] ?? '';
};

/**
 * The DS week view's view-model for a plan (DS #660), built from day
 * groups: weekday heading, date line, mapped entries, and totals.
 * `mapEntry` is the host's entry mapping, applied in plan order. Returns
 * null with no day anchor (hosts omit `weekView`). Week grid contract
 * (DS #941): each day carries its FULL entry list; the DS page owns
 * truncation/breakpoint switching, so hosts must not pre-truncate.
 */
export const buildMealPlanWeekView = <TEntry>(
  plan: MealPlanDetail,
  mapEntry: (entry: MealPlanEntry) => TEntry,
): {
  days: {
    id: string;
    label: string;
    dateLabel: string;
    entries: TEntry[];
    dailyTotals: {label: string; valueLabel: string}[];
    satietyLabel?: string;
  }[];
} | null => {
  const groups = groupMealPlanEntriesByDay(plan);
  if (
    groups.length === 0 ||
    // An undated entry in a plan with no startsOn anchor can never be
    // grouped; returning a week view would hide it. Fall back to the
    // flat list, which contains every entry.
    plan.entries.some(entry => !entry.day && !plan.startsOn)
  ) {
    return null;
  }
  return {
    days: groups.map(group => ({
      id: group.day,
      label: mealPlanDayLabel(group.day),
      dateLabel: group.day,
      entries: group.entries.map(mapEntry),
      ...buildMealPlanDayTotals(group),
    })),
  };
};
