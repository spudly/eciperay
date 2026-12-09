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
 * Meal plan drag-and-drop core (#646 tranche 4). The DS owns no drag
 * dependency: rows expose handles/data props, hosts own mechanics, and
 * the DS page lacks drag-handle/droppable render props (filed as
 * design-system #965). Everything not needing a DS node lives here:
 * drag/drop id encoding (entries by client key, days by `YYYY-MM-DD`),
 * drop resolution to one `moveEntry` edit via the whole-plan PUT +
 * 409-rebase protocol, and member moves as whole-object meal inputs.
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
 * Resolve a drop to the single plan edit performing it, or null when it
 * changes nothing. On a day: move there, appended after that day's
 * entries. On another entry: move to that entry's day, inserted before
 * it. On a meal entry: null (joining a meal is a meals-API operation).
 * On itself or an unknown key: null.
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
  return mealPlanEntryEditForEntryTarget(entries, activeClientKey, target);
};

const mealPlanEntryEditForEntryTarget = (
  entries: MealPlanEntry[],
  activeClientKey: string,
  target: Extract<MealPlanDropTarget, {kind: 'entry'}>,
): MealPlanEntryEdit | null => {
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
 * Move one recipe member between meals (#646 tranche 4): the two
 * whole-object meal inputs (source without the member, target with it
 * appended at existing servings), or null when not a source member or
 * already a target member. Host saves both via `saveMealEdit`'s 409
 * protocol; meals are SHARED, so the move applies everywhere.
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
 * Drag id for one meal member: source entry's client key plus recipe id,
 * behind a `member:` prefix. Members are addressed by recipe id (as the
 * meals API addresses them); the recipe id is the segment after the LAST
 * colon, since entry client keys contain their own colons.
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
