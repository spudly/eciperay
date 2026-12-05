import type {
  MealPlanDetail,
  MealPlanEntry,
  MealPlanInput,
} from '@eciperay/types';

import {isConflictError} from './mealEditInputs.js';
import {
  mealPlanEntryClientKey,
  type MealPlanEntryEdit,
} from './mealPlanInlineEdits.js';
import {buildMealPlanInputFromDetail} from './mealPlanInput.js';

/**
 * Single-step undo for meal plan drag/delete (#777, tranche 1):
 * the Google Calendar post-drag pattern. When a plan edit that
 * is hard to reverse by hand — a drag (which the client core
 * resolves to a `moveEntry` edit) or a delete — is about to be
 * saved, the host captures the plan's pre-mutation entry set
 * here; after the save lands it offers that snapshot in a
 * snackbar, and Undo restores the snapshot through the same
 * whole-plan PUT every other plan edit uses.
 *
 * Only plan-shaped edits are undoable this way. Meal-content
 * drag outcomes (a recipe entry joining a meal, a member moving
 * between meals) write through the meals API as well as the
 * plan, so restoring plan entries alone would not undo them —
 * they capture no undo. Any other successful plan edit clears a
 * pending undo instead of letting it go stale: restoring an old
 * snapshot would silently revert that edit too.
 */
export type MealPlanUndo = {
  /** The plan's entries exactly as they were before the edit. */
  entries: MealPlanEntry[];
  /** The snackbar line naming what the edit did. */
  message: string;
};

/**
 * Capture the undo for one plan edit, or null when the edit is
 * not undoable. The snapshot is a copy of the entries array —
 * the edit application never mutates entry objects in place, so
 * holding the pre-edit entries preserves the exact prior set
 * (order, days, quantities, servings).
 */
export const captureMealPlanUndo = (
  plan: MealPlanDetail,
  edit: MealPlanEntryEdit,
): MealPlanUndo | null => {
  if (edit.type !== 'delete' && edit.type !== 'moveEntry') {
    return null;
  }
  const entry = plan.entries.find(
    candidate => mealPlanEntryClientKey(candidate) === edit.clientKey,
  );
  if (!entry) {
    return null;
  }
  return {
    entries: [...plan.entries],
    message:
      edit.type === 'delete'
        ? `Deleted “${entry.title}”`
        : `Moved “${entry.title}”`,
  };
};

/**
 * Restore a captured undo: PUT the current plan with its
 * entries replaced by the snapshot. The plan passed in is the
 * latest known plan (its `updatedAt` is the concurrency token);
 * on a 409 the plan changed elsewhere — refetch it and PUT the
 * snapshot onto the fresh plan's metadata once more. A second
 * conflict, or any other error, propagates to the caller.
 */
export const saveMealPlanUndo = async (args: {
  plan: MealPlanDetail;
  undo: MealPlanUndo;
  put: (id: string, input: MealPlanInput) => Promise<MealPlanDetail>;
  refetch: (id: string) => Promise<MealPlanDetail>;
}): Promise<MealPlanDetail> => {
  const restored: MealPlanDetail = {...args.plan, entries: args.undo.entries};
  try {
    return await args.put(
      restored.id,
      buildMealPlanInputFromDetail(restored),
    );
  } catch (error) {
    if (!isConflictError(error)) {
      throw error;
    }
    const fresh = await args.refetch(args.plan.id);
    const rebased: MealPlanDetail = {...fresh, entries: args.undo.entries};
    return args.put(rebased.id, buildMealPlanInputFromDetail(rebased));
  }
};
