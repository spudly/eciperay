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
  const active = entries.find(
    entry => mealPlanEntryClientKey(entry) === activeClientKey,
  );
  if (!active) {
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

/** The sole member a drop-on-a-day wrap creates a meal from. */
export type MealPlanWrappedMember =
  | {
      kind: 'recipe';
      recipeId: string;
      servingsToCook: number;
      servingsToEat: number;
    }
  | {
      kind: 'ingredient';
      name: string;
      quantity: number | null;
      unit: string | null;
      servingsToCook: number;
      servingsToEat: number;
    };

/**
 * Build the POST /meals input for the drop-on-a-day wrap
 * (#646, tranche 4): a recipe or direct ingredient dropped
 * directly onto a day (not onto a meal) is wrapped in a NEW
 * meal with that item as its sole member. The host POSTs this
 * input, then adds the created meal to the plan on that day
 * (a second write — a plan `add` edit through
 * `saveMealPlanEdit`). The meal's title is the dropped item's
 * title/name, composed by the host.
 */
export const buildWrappedMealInput = (args: {
  title: string;
  member: MealPlanWrappedMember;
}): MealInput => {
  // A create carries no expectedUpdatedAt (there is no prior
  // version to conflict with).
  const base: MealInput = {title: args.title, notes: null, recipes: [], ingredients: []};
  if (args.member.kind === 'recipe') {
    return {
      ...base,
      recipes: [
        {
          recipeId: args.member.recipeId,
          servingsToCook: args.member.servingsToCook,
          servingsToEat: args.member.servingsToEat,
        },
      ],
    };
  }
  return {
    ...base,
    ingredients: [
      {
        name: args.member.name,
        quantity: args.member.quantity,
        unit: args.member.unit,
        servingsToCook: args.member.servingsToCook,
        servingsToEat: args.member.servingsToEat,
      },
    ],
  };
};
