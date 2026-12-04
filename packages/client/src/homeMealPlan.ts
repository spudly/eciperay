import type {MealPlan, MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {groupMealPlanEntriesByDay} from './mealPlanDayGroups.js';
import {queryKeys} from './queryKeys.js';

type ListMealPlansFn = () => Promise<MealPlan[]>;
type GetMealPlanFn = (id: string) => Promise<MealPlanDetail>;

/** The signed-in landing lead's meal-plan slice (#832): the plan that
 * covers the day, plus that day's entries in plan order. */
export type HomeTodaysMealPlan = {
  plan: MealPlanDetail;
  entries: MealPlanEntry[];
};

/**
 * Whether a plan covers a calendar day (`YYYY-MM-DD`): inside its
 * `startsOn`–`endsOn` range, with a null bound leaving that side open
 * (an undated plan covers every day).
 */
export const mealPlanCoversDay = (plan: MealPlan, day: string): boolean =>
  (plan.startsOn === null || plan.startsOn <= day) &&
  (plan.endsOn === null || day <= plan.endsOn);

/**
 * The plan the landing lead shows for a day (#832): among the plans
 * covering the day, the most recently updated one — when plans
 * overlap, the one the user touched last is the live one. Null when
 * no plan covers the day.
 */
export const selectMealPlanForDay = (
  plans: MealPlan[],
  day: string,
): MealPlan | null => {
  const covering = plans.filter(plan => mealPlanCoversDay(plan, day));
  covering.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return covering[0] ?? null;
};

/**
 * The personalized lead's meal-plan query for the unified landing
 * page (#832, Stephen's decision 2026-12-03: the signed-in lead is
 * personalized — recent recipes plus today's meal plan). Lists the
 * user's plans, selects the one covering `day`, loads its detail,
 * and returns the day's entries via the shared day grouping (#539
 * semantics: an entry with an explicit day belongs to that day;
 * undated entries fall back to the plan's first day). Resolves null
 * when no plan covers the day — the lead then shows its recent
 * recipes alone.
 */
export const homeTodaysMealPlanQueryOptions = (
  listMealPlans: ListMealPlansFn,
  getMealPlan: GetMealPlanFn,
  day: string,
) => ({
  queryKey: [...queryKeys.mealPlans(), 'home-today', day] as const,
  queryFn: async (): Promise<HomeTodaysMealPlan | null> => {
    const plans = await listMealPlans();
    const selected = selectMealPlanForDay(plans, day);
    if (!selected) {
      return null;
    }
    const detail = await getMealPlan(selected.id);
    const group = groupMealPlanEntriesByDay(detail).find(
      entry => entry.day === day,
    );
    return {plan: detail, entries: group?.entries ?? []};
  },
});
