import type {
  AggregatedNutrition,
  MealPlanDetail,
  MealPlanEntry,
} from '@eciperay/types';

import {sumDayTotals} from './mealPlanDayTotals.js';


/**
 * Week-view grouping for a meal plan (#539): the host side of the DS
 * MealPlanDetailPage week view (DS #660). Entries may carry an explicit `day`
 * (#539's data model); the rest fall back as described below.
 */
export type MealPlanDayGroup = {
  /** The day's date, `YYYY-MM-DD` — also the group's stable key. */
  day: string;
  /** The day's entries, in plan order. Empty for a range day with none. */
  entries: MealPlanEntry[];
  /**
   * The day's totals from servings eaten: each entry's (already eaten-basis)
   * nutrition scaled by its quantity, summed. Null when no entry of the day
   * carries usable nutrition. Satiety is the prepared-weight-weighted average
   * of the contributing entries' scores (DS #660 leaves the day's satiety
   * aggregation to the host).
   */
  totals: AggregatedNutrition | null;
};

const DAY_MS = 86_400_000;

/** Whole days from `from` to `to` (both `YYYY-MM-DD`); NaN-safe. */
const dayDiff = (from: string, to: string): number =>
  Math.floor(
    (Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) /
      DAY_MS,
  );

const addDays = (day: string, count: number): string =>
  new Date(Date.parse(`${day}T00:00:00.000Z`) + count * DAY_MS)
    .toISOString()
    .slice(0, 10);

/**
 * Fill empty columns only for sane spans: a plan's date range is a week in
 * practice, and an accidental year-long range must not mint hundreds of empty
 * columns.
 */
const MAX_FILLED_RANGE_DAYS = 31;

/**
 * Group a plan's entries by day for the week view.
 *
 * - An entry with an explicit `day` groups under that day.
 * - An entry without one falls back to plan order from `startsOn`: it joins the
 *   plan's first day (dated entries on `startsOn` keep their relative order
 *   around it). The fallback deliberately does NOT invent a meals-per-day split
 *   — plans carry 1–3+ entries a day, so distributing undated entries across
 *   days would fabricate data (the rejected Option B of #539).
 * - When the plan declares a `startsOn`–`endsOn` range of at most
 *   MAX_FILLED_RANGE_DAYS, every day of the range gets a group (empty days
 *   included, so a week renders as a full calendar); dated entries outside the
 *   range still get their own groups.
 * - A plan with no day anchor at all (no entry days and no `startsOn`) returns no
 *   groups: hosts then render the flat entry list, so such a plan still renders
 *   — never an error, never an empty page.
 */
const seedEntriesByDay = (
  plan: MealPlanDetail,
): Map<string, MealPlanEntry[]> => {
  const byDay = new Map<string, MealPlanEntry[]>();
  const push = (day: string, entry: MealPlanEntry) => {
    const list = byDay.get(day);
    if (list) {
      list.push(entry);
    } else {
      byDay.set(day, [entry]);
    }
  };
  // Entries arrive in plan order (sortOrder); grouping preserves it
  // within each day.
  for (const entry of plan.entries) {
    const day = entry.day ?? plan.startsOn;
    if (day) {
      push(day, entry);
    }
  }
  return byDay;
};

const fillDeclaredRange = (
  byDay: Map<string, MealPlanEntry[]>,
  plan: MealPlanDetail,
): void => {
  // Fill the declared range BEFORE the empty check: an empty plan
  // (the details-only create flow, #646 tranche 1) has no entries to
  // seed groups from, but its days must still render — they carry
  // the day sections' Add actions, the only way to add a first entry.
  if (plan.startsOn && plan.endsOn) {
    const span = dayDiff(plan.startsOn, plan.endsOn);
    if (span >= 0 && span < MAX_FILLED_RANGE_DAYS) {
      for (let offset = 0; offset <= span; offset += 1) {
        const day = addDays(plan.startsOn, offset);
        if (!byDay.has(day)) {
          byDay.set(day, []);
        }
      }
    }
  }
};

export const groupMealPlanEntriesByDay = (
  plan: MealPlanDetail,
): MealPlanDayGroup[] => {
  const byDay = seedEntriesByDay(plan);
  fillDeclaredRange(byDay, plan);
  if (byDay.size === 0) {
    return [];
  }
  return [...byDay.entries()]
    /* c8 ignore next -- the comparator only compares distinct day strings (unique Map keys), so the equal arm cannot occur */
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([day, entries]) => ({day, entries, totals: sumDayTotals(entries)}));
};

