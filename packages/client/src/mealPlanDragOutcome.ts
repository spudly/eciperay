import type {MealPlanEntry} from '@eciperay/types';

import {
  mealPlanEntryEditForDragIds,
  parseMealPlanDropId,
  parseMealPlanEntryDragId,
  parseMealPlanMemberDragId,
} from './mealPlanDrag.js';
import {mealPlanEntryClientKey, type MealPlanEntryEdit} from './mealPlanInlineEdits.js';

/**
 * The full outcome of one drag on the meal plan view (#646,
 * tranche 4): the host's drag-end translation. Entry drags that
 * land on a day or another entry are the single plan edit
 * `mealPlanEntryEditForDragIds` already resolves; the remaining
 * shapes are meal-content operations the host orchestrates
 * through the meals API (the builders in mealPlanDrag.ts),
 * because joining a meal is not a plan edit:
 *
 * - A recipe ENTRY dropped on a meal entry joins that meal
 *   (`recipeEntryToMeal`): the host adds the recipe to the meal
 *   at the entry's servings, then deletes the plan entry.
 * - A meal MEMBER dropped on a different meal entry moves
 *   between the meals (`memberMove`); dropped on a day it wraps
 *   in a new meal on that day (`memberToDay`): the host creates
 *   the wrapped meal (`buildWrappedMealInput`), adds it to the
 *   plan on that day, then removes the member from its source
 *   meal — in that order, so the recipe is never lost.
 * - A member dropped on its own meal, a meal entry dropped on a
 *   meal entry, an unknown key, or a foreign id: null.
 */
export type MealPlanDragOutcome =
  | {kind: 'planEdit'; edit: MealPlanEntryEdit}
  | {
      kind: 'recipeEntryToMeal';
      entryClientKey: string;
      mealEntryClientKey: string;
    }
  | {
      kind: 'memberMove';
      sourceEntryClientKey: string;
      targetEntryClientKey: string;
      recipeId: string;
    }
  | {
      kind: 'memberToDay';
      sourceEntryClientKey: string;
      recipeId: string;
      day: string;
    };

type EntryByKey = Map<string, MealPlanEntry>;

const memberDragOutcome = (
  entryByKey: EntryByKey,
  member: {sourceEntryClientKey: string; recipeId: string},
  target: NonNullable<ReturnType<typeof parseMealPlanDropId>>,
): MealPlanDragOutcome | null => {
  const source = entryByKey.get(member.sourceEntryClientKey);
  if (source?.type !== 'meal') {
    return null;
  }
  if (target.kind === 'day') {
    return {
      kind: 'memberToDay',
      sourceEntryClientKey: member.sourceEntryClientKey,
      recipeId: member.recipeId,
      day: target.day,
    };
  }
  return memberMoveOutcome(entryByKey, member, target);
};

const memberMoveOutcome = (
  entryByKey: EntryByKey,
  member: {sourceEntryClientKey: string; recipeId: string},
  target: {clientKey: string},
): MealPlanDragOutcome | null => {
  const targetKey = target.clientKey;
  if (targetKey === member.sourceEntryClientKey) {
    return null;
  }
  const targetEntry = entryByKey.get(targetKey);
  if (targetEntry?.type !== 'meal') {
    return null;
  }
  return {
    kind: 'memberMove',
    sourceEntryClientKey: member.sourceEntryClientKey,
    targetEntryClientKey: targetKey,
    recipeId: member.recipeId,
  };
};

const recipeEntryToMealOutcome = (
  entryByKey: EntryByKey,
  activeClientKey: string,
  target: Extract<
    NonNullable<ReturnType<typeof parseMealPlanDropId>>,
    {kind: 'mealEntry'}
  >,
): MealPlanDragOutcome | null => {
  const active = entryByKey.get(activeClientKey);
  const mealEntry = entryByKey.get(target.clientKey);
  if (active?.type !== 'recipe' || mealEntry?.type !== 'meal') {
    return null;
  }
  return {
    kind: 'recipeEntryToMeal',
    entryClientKey: activeClientKey,
    mealEntryClientKey: target.clientKey,
  };
};

export const mealPlanDragOutcomeForDragIds = (
  entries: MealPlanEntry[],
  activeId: string,
  overId: string | null,
): MealPlanDragOutcome | null => {
  if (!overId) {
    return null;
  }
  const target = parseMealPlanDropId(overId);
  if (!target) {
    return null;
  }
  const entryByKey: EntryByKey = new Map(
    entries.map(entry => [mealPlanEntryClientKey(entry), entry] as const),
  );
  const member = parseMealPlanMemberDragId(activeId);
  if (member) {
    return memberDragOutcome(entryByKey, member, target);
  }
  const activeClientKey = parseMealPlanEntryDragId(activeId);
  if (!activeClientKey) {
    return null;
  }
  if (target.kind === 'mealEntry') {
    return recipeEntryToMealOutcome(entryByKey, activeClientKey, target);
  }
  const edit = mealPlanEntryEditForDragIds(entries, activeId, overId);
  return edit ? {kind: 'planEdit', edit} : null;
};
