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
 * The DS week view's view-model for a plan (DS #660), built from the day
 * groups: each day's heading (weekday), date line, mapped entries, and
 * pre-labelled totals rows. `mapEntry` is the host's own entry mapping (href
 * composition differs per platform), applied per entry in plan order. Returns
 * null when the plan has no day anchor — hosts then omit `weekView` and the DS
 * page renders its flat entry list.
 *
 * Week grid contract (DS #941, @spudly/ui 15 — eciperay #646 tranche 2):
 * each day carries its FULL entry list, never a host-truncated one. The DS
 * page owns the presentation switch: at or above its tablet breakpoint
 * (768) it renders the fixed 7-column no-wrap grid, truncating each column
 * at its DS-fixed entry limit with a "+N more" line; below the breakpoint
 * it switches internally to the single-day view, which renders every
 * entry. Pre-truncating here would hide entries from the day view, and
 * hosts must not reimplement the breakpoint — they only supply this data
 * (plus, when inline editing is wired, the focused-day pair, which the
 * page prefers over its internally tracked day when supplied).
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
