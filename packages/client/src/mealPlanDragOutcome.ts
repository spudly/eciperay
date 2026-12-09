import type {MealPlanEntry} from '@eciperay/types';

import {
  mealPlanEntryEditForDragIds,
  parseMealPlanDropId,
  parseMealPlanEntryDragId,
  parseMealPlanMemberDragId,
} from './mealPlanDrag.js';
import {mealPlanEntryClientKey, type MealPlanEntryEdit} from './mealPlanInlineEdits.js';

/**
 * Full outcome of one drag (#646 tranche 4): the host's drag-end
 * translation. Drops on a day/entry are the plan edit from
 * mealPlanDrag.ts; the rest are meals-API operations: a recipe entry on
 * a meal entry joins it, a member on another meal moves, a member on a
 * day wraps in a new meal on that day (create, add to plan, then remove
 * from source, in that order). Own-meal/meal-on-meal/unknown: null.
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
