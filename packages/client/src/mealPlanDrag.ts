import type {MealDetail, MealInput, MealPlanEntry} from '@eciperay/types';

import {
  buildMealInputWithAddedRecipe,
  buildMealInputWithoutMember,
} from './mealEditInputs.js';
import {
  mealPlanEntryClientKey,
  type MealPlanEntryEdit,
} from './mealPlanInlineEdits.js';

/**
 * Meal plan drag-and-drop core (#646, tranche 4).
 *
 * Boundary (Stephen, 2026-11-09): the design system owns NO
 * drag dependency — DS rows expose drag handles / data props
 * and hosts own the drag mechanics (web: @dnd-kit, as in
 * RecipeFormHost; native: react-native-draggable-flatlist).
 * The DS `MealPlanDetailPage` already carries the day
 * droppable-slot STATE props (`isDropTarget` / `isDropActive`
 * on each day, DS #941/#954), but it exposes no drag-handle or
 * droppable render prop for entries, members, or day columns,
 * so a host cannot yet bind a drag activator or a droppable
 * node to the rows the page renders. That surface is filed as
 * design-system #965; when it ships, the host wiring is a thin
 * translation of drag events into the pure functions below —
 * everything drag-shaped that does NOT need a DS node lives
 * here, in the shared client, so web and native share it:
 *
 * - Drag/drop id encoding: entries drag by CLIENT key (server
 *   entry ids churn on every whole-plan save — see
 *   mealPlanInlineEdits), days drop by their `YYYY-MM-DD` id.
 * - Drop resolution: a resolved drop target becomes ONE
 *   `moveEntry` plan edit, saved through the tranche-1
 *   whole-plan PUT + 409-rebase protocol (`saveMealPlanEdit`).
 * - Member moves between meals and the drop-on-a-day wrap are
 *   meal-content operations (the meals API), built here as
 *   whole-object inputs for the tranche-1 `saveMealEdit`
 *   protocol; the host orchestrates the writes.
 */

/** A resolved drop target for a dragged plan entry. */
export type MealPlanDropTarget =
  | {kind: 'day'; day: string}
  | {kind: 'entry'; clientKey: string}
  | {kind: 'mealEntry'; clientKey: string};

/**
 * The drag id for one plan entry: its client key behind an
 * `entry:` prefix. Hosts use this as the draggable id (web:
 * dnd-kit's active/over ids are these strings verbatim).
 */
export const mealPlanEntryDragId = (clientKey: string): string =>
  `entry:${clientKey}`;

/** The drop id for one day column/cell (`YYYY-MM-DD` day). */
export const mealPlanDayDropId = (day: string): string => `day:${day}`;

/**
 * The drop id for one meal entry as a drop target (a recipe or
 * member dropped onto the meal joins it — "Add to meal", as
 * distinct from the day drop's "New meal" wrap).
 */
export const mealPlanMealDropId = (clientKey: string): string =>
  `meal:${clientKey}`;

/** Parse a drag id back to the entry client key it encodes. */
export const parseMealPlanEntryDragId = (id: string): string | null =>
  id.startsWith('entry:') ? id.slice('entry:'.length) : null;

/** Parse a drop id back to its target; null for foreign ids. */
export const parseMealPlanDropId = (id: string): MealPlanDropTarget | null => {
  if (id.startsWith('day:')) {
    return {kind: 'day', day: id.slice('day:'.length)};
  }
  if (id.startsWith('meal:')) {
    return {kind: 'mealEntry', clientKey: id.slice('meal:'.length)};
  }
  if (id.startsWith('entry:')) {
    return {kind: 'entry', clientKey: id.slice('entry:'.length)};
  }
  return null;
};

/**
 * Resolve a plan entry's drop to the single plan edit that
 * performs it, or null when the drop changes nothing:
 *
 * - On a day: the entry moves to that day, appended after the
 *   day's current entries (a reorder within the same day via a
 *   day drop is a no-op when the entry is already last there —
 *   the edit still re-appends it, which is that same order).
 * - On another entry: the dragged entry moves to that entry's
 *   day, inserted immediately before it (hosts wanting
 *   after-placement build the `moveEntry` edit directly).
 * - On a meal entry: null. Joining a meal is a meal-content
 *   operation (meals API), not a plan edit — the host routes it
 *   through the member builders below plus a plan delete of
 *   the dragged recipe entry.
 * - On itself, or an unknown active key: null.
 */
export const mealPlanEntryEditForDrop = (
  entries: MealPlanEntry[],
  activeClientKey: string,
  target: MealPlanDropTarget,
): MealPlanEntryEdit | null => {
  if (!entries.some(entry => mealPlanEntryClientKey(entry) === activeClientKey)) {
    return null;
  }
  if (target.kind === 'mealEntry') {
    return null;
  }
  if (target.kind === 'day') {
    return {
      type: 'moveEntry',
      clientKey: activeClientKey,
      targetDay: target.day,
    };
  }
  if (target.clientKey === activeClientKey) {
    return null;
  }
  const targetEntry = entries.find(
    entry => mealPlanEntryClientKey(entry) === target.clientKey,
  );
  if (!targetEntry) {
    return null;
  }
  return {
    type: 'moveEntry',
    clientKey: activeClientKey,
    targetDay: targetEntry.day,
    targetClientKey: target.clientKey,
    placement: 'before',
  };
};

/**
 * Resolve raw drag ids (as a host drag library reports them)
 * straight to the plan edit: the active id must be an entry
 * drag id and the over id a parseable drop id. Anything else —
 * no drop target, foreign ids, a self-drop — is null.
 */
export const mealPlanEntryEditForDragIds = (
  entries: MealPlanEntry[],
  activeId: string,
  overId: string | null,
): MealPlanEntryEdit | null => {
  if (!overId) {
    return null;
  }
  const activeClientKey = parseMealPlanEntryDragId(activeId);
  const target = parseMealPlanDropId(overId);
  if (!activeClientKey || !target) {
    return null;
  }
  return mealPlanEntryEditForDrop(entries, activeClientKey, target);
};

/**
 * Move one recipe member from one meal to another (#646,
 * tranche 4: recipes drag between meals): the two whole-object
 * meal inputs for the meals-API PUTs — the source without the
 * member, the target with it appended at the member's existing
 * servings. Null when the recipe is not a member of the source
 * or is already a member of the target (adding is a no-op
 * there, per `buildMealInputWithAddedRecipe`). The host saves
 * both through `saveMealEdit`'s 409 protocol; the meals are
 * SHARED objects, so the move applies everywhere they are used
 * (the tranche-1 shared-meal rule).
 */
export const buildMealInputsForMemberMove = (
  source: MealDetail,
  target: MealDetail,
  recipeId: string,
): {sourceInput: MealInput; targetInput: MealInput} | null => {
  const member = source.members.find(
    candidate => candidate.recipeId === recipeId,
  );
  if (!member) {
    return null;
  }
  if (target.members.some(candidate => candidate.recipeId === recipeId)) {
    return null;
  }
  return {
    sourceInput: buildMealInputWithoutMember(source, recipeId),
    targetInput: buildMealInputWithAddedRecipe(target, recipeId, {
      servingsToCook: member.servingsToCook,
      servingsToEat: member.servingsToEat,
    }),
  };
};

export {buildWrappedMealInput, type MealPlanWrappedMember} from './mealPlanWrap.js';

/**
 * The drag id for one meal member (a recipe inside a meal
 * entry): the source entry's client key plus the recipe id,
 * behind a `member:` prefix. Members are addressed by recipe id
 * because that is how the meals API addresses them
 * (`buildMealInputsForMemberMove`); the source entry key rides
 * along so a drop can find both meals from the drag ids alone.
 * The recipe id is the segment after the LAST colon — entry
 * client keys contain their own colons (`meal:<id>@<day>`), and
 * recipe ids never do.
 */
export const mealPlanMemberDragId = (
  sourceEntryClientKey: string,
  recipeId: string,
): string => `member:${sourceEntryClientKey}:${recipeId}`;

/** Parse a member drag id back to its parts; null for foreign ids. */
export const parseMealPlanMemberDragId = (
  id: string,
): {sourceEntryClientKey: string; recipeId: string} | null => {
  if (!id.startsWith('member:')) {
    return null;
  }
  const rest = id.slice('member:'.length);
  const splitAt = rest.lastIndexOf(':');
  if (splitAt <= 0 || splitAt === rest.length - 1) {
    return null;
  }
  return {
    sourceEntryClientKey: rest.slice(0, splitAt),
    recipeId: rest.slice(splitAt + 1),
  };
};

/**
 * The full outcome of one drag on the meal plan view (#646,
 * tranche 4): the host's drag-end translation. Entry drags that
 * land on a day or another entry are the single plan edit
 * `mealPlanEntryEditForDragIds` already resolves; the remaining
 * shapes are meal-content operations the host orchestrates
 * through the meals API (the builders above), because joining a
 * meal is not a plan edit:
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
  const entryByKey = new Map(
    entries.map(entry => [mealPlanEntryClientKey(entry), entry] as const),
  );

  const member = parseMealPlanMemberDragId(activeId);
  if (member) {
    const source = entryByKey.get(member.sourceEntryClientKey);
    if (!source || source.type !== 'meal') {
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
    const targetKey =
      target.kind === 'mealEntry' || target.kind === 'entry'
        ? target.clientKey
        : null;
    if (!targetKey || targetKey === member.sourceEntryClientKey) {
      return null;
    }
    const targetEntry = entryByKey.get(targetKey);
    if (!targetEntry || targetEntry.type !== 'meal') {
      return null;
    }
    return {
      kind: 'memberMove',
      sourceEntryClientKey: member.sourceEntryClientKey,
      targetEntryClientKey: targetKey,
      recipeId: member.recipeId,
    };
  }

  const activeClientKey = parseMealPlanEntryDragId(activeId);
  if (!activeClientKey) {
    return null;
  }
  if (target.kind === 'mealEntry') {
    const active = entryByKey.get(activeClientKey);
    const mealEntry = entryByKey.get(target.clientKey);
    if (
      !active ||
      active.type !== 'recipe' ||
      !mealEntry ||
      mealEntry.type !== 'meal'
    ) {
      return null;
    }
    return {
      kind: 'recipeEntryToMeal',
      entryClientKey: activeClientKey,
      mealEntryClientKey: target.clientKey,
    };
  }
  const edit = mealPlanEntryEditForDragIds(entries, activeId, overId);
  return edit ? {kind: 'planEdit', edit} : null;
};
