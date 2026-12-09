import type {
  MealDetail,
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
 * Single-step undo for meal plan drag/delete (#777 tranche 1): the
 * Google Calendar post-drag pattern. Before saving a hard-to-reverse
 * edit, the host captures the pre-mutation entry set; Undo restores it
 * via the same whole-plan PUT. Meal-content outcomes (#931) also carry
 * pre-drag meal snapshots (and any created meal's id, which undo
 * deletes). Any other successful plan edit clears a pending undo.
 */
export type MealPlanUndo = {
  /** The plan's entries exactly as they were before the edit. */
  entries: MealPlanEntry[];
  /** The snackbar line naming what the edit did. */
  message: string;
  /**
   * Pre-drag snapshots of the meals a meal-content drag wrote
   * (#931), in restore order. Absent for plan-only undos.
   */
  meals?: MealDetail[];
  /**
   * The meal a wrap-to-day drag created (#931): undo deletes
   * it after the plan and source-meal snapshots are restored.
   */
  createdMealId?: string;
  /**
   * Whether undo restores the plan entries. A member move
   * between meals changes no plan entry, so its undo skips the
   * whole-plan PUT (false); every other undo restores them
   * (true, the default when absent).
   */
  restorePlanEntries?: boolean;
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
