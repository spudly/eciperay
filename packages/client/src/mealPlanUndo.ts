import type {
  MealDetail,
  MealPlanDetail,
  MealPlanEntry,
  MealPlanInput,
  MealInput,
} from '@eciperay/types';

import {
  buildMealInputFromDetail,
  isConflictError,
  saveMealEdit,
} from './mealEditInputs.js';
import {
  mealPlanEntryClientKey,
  type MealPlanEntryEdit,
} from './mealPlanInlineEdits.js';
import type {MealPlanDragOutcome} from './mealPlanDragOutcome.js';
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
 * Plan-shaped edits are undoable with the entry snapshot
 * alone. Meal-content drag outcomes (#931) write through the
 * meals API as well as the plan, so their undo additionally
 * carries the pre-drag snapshot of every meal they touch (and,
 * for the wrap-to-day outcome, the id of the meal the drag
 * created, which undo deletes) — restoring the plan entries
 * plus those meal snapshots undoes the whole drag. Any other
 * successful plan edit clears a pending undo instead of letting
 * it go stale: restoring an old snapshot would silently revert
 * that edit too.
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

type MealContentDragOutcome = Exclude<MealPlanDragOutcome, {kind: 'planEdit'}>;

const copyMealSnapshot = (meal: MealDetail): MealDetail => ({
  ...meal,
  members: meal.members.map(member => ({...member})),
  ingredients: meal.ingredients.map(ingredient => ({...ingredient})),
});

/**
 * Capture the undo for one meal-content drag outcome (#931),
 * or null when the drag's entries or meals cannot be found (a
 * stale drag the host's own guards will also drop). The host
 * calls this with the FRESH meal details it fetched for the
 * drag, before any of the drag's writes land, so the snapshots
 * are the exact pre-drag meal contents. For `memberToDay` the
 * host calls it after creating the wrapped meal and passes
 * `createdMealId`, so undo can delete that meal once the plan
 * no longer references it.
 *
 * Restore order inside the capture matters: for a member move
 * the meals are [source, target], so undo puts the member back
 * in the source before removing it from the target — the member
 * is transiently in both meals, never in neither (the same
 * never-lose-the-item rule the drag itself follows).
 */
export const captureMealPlanDragUndo = (args: {
  plan: MealPlanDetail;
  outcome: MealContentDragOutcome;
  meals: readonly MealDetail[];
  createdMealId?: string;
}): MealPlanUndo | null => {
  const {plan, outcome} = args;
  const snapshotFor = (mealId: string): MealDetail | undefined =>
    args.meals.find(meal => meal.id === mealId);
  const entryFor = (clientKey: string): MealPlanEntry | undefined =>
    plan.entries.find(
      candidate => mealPlanEntryClientKey(candidate) === clientKey,
    );
  if (outcome.kind === 'recipeEntryToMeal') {
    const recipeEntry = entryFor(outcome.entryClientKey);
    const mealEntry = entryFor(outcome.mealEntryClientKey);
    if (recipeEntry?.type !== 'recipe' || mealEntry?.type !== 'meal') {
      return null;
    }
    const meal = snapshotFor(mealEntry.mealId);
    if (!meal) {
      return null;
    }
    return {
      entries: [...plan.entries],
      message: `Moved “${recipeEntry.title}”`,
      meals: [copyMealSnapshot(meal)],
    };
  }
  if (outcome.kind === 'memberMove') {
    const sourceEntry = entryFor(outcome.sourceEntryClientKey);
    const targetEntry = entryFor(outcome.targetEntryClientKey);
    if (sourceEntry?.type !== 'meal' || targetEntry?.type !== 'meal') {
      return null;
    }
    const source = snapshotFor(sourceEntry.mealId);
    const target = snapshotFor(targetEntry.mealId);
    const member = source?.members.find(
      candidate => candidate.recipeId === outcome.recipeId,
    );
    if (!source || !target || !member) {
      return null;
    }
    return {
      entries: [...plan.entries],
      message: `Moved “${member.title}”`,
      meals: [copyMealSnapshot(source), copyMealSnapshot(target)],
      restorePlanEntries: false,
    };
  }
  // memberToDay: the member wraps into a newly created meal.
  const sourceEntry = entryFor(outcome.sourceEntryClientKey);
  if (sourceEntry?.type !== 'meal' || !args.createdMealId) {
    return null;
  }
  const source = snapshotFor(sourceEntry.mealId);
  const member = source?.members.find(
    candidate => candidate.recipeId === outcome.recipeId,
  );
  if (!source || !member) {
    return null;
  }
  return {
    entries: [...plan.entries],
    message: `Moved “${member.title}”`,
    meals: [copyMealSnapshot(source)],
    createdMealId: args.createdMealId,
  };
};

/**
 * Restore a captured meal-content drag undo (#931), in an
 * order that never loses the dragged item:
 *
 * 1. Restore the plan entries (skipped for a member move,
 *    which changed none) — this re-adds a dragged recipe entry
 *    and detaches a wrapped meal from the plan before it is
 *    deleted.
 * 2. Restore each meal snapshot through the meals API's
 *    409-rebase protocol: the snapshot's contents ride on the
 *    fresh meal's `expectedUpdatedAt`, so a conflict retries
 *    with the snapshot, not the post-drag contents.
 * 3. Delete the meal a wrap-to-day drag created.
 *
 * Returns the saved plan when the plan was restored, else null.
 */
export const saveMealPlanDragUndo = async (args: {
  plan: MealPlanDetail;
  undo: MealPlanUndo;
  putPlan: (id: string, input: MealPlanInput) => Promise<MealPlanDetail>;
  refetchPlan: (id: string) => Promise<MealPlanDetail>;
  putMeal: (id: string, input: MealInput) => Promise<MealDetail>;
  refetchMeal: (id: string) => Promise<MealDetail>;
  deleteMeal: (id: string) => Promise<unknown>;
}): Promise<MealPlanDetail | null> => {
  let saved: MealPlanDetail | null = null;
  if (args.undo.restorePlanEntries !== false) {
    saved = await saveMealPlanUndo({
      plan: args.plan,
      undo: args.undo,
      put: args.putPlan,
      refetch: args.refetchPlan,
    });
  }
  for (const snapshot of args.undo.meals ?? []) {
    await saveMealEdit({
      meal: snapshot,
      buildInput: fresh => ({
        ...buildMealInputFromDetail(snapshot),
        expectedUpdatedAt: fresh.updatedAt,
      }),
      put: args.putMeal,
      refetch: args.refetchMeal,
    });
  }
  if (args.undo.createdMealId) {
    await args.deleteMeal(args.undo.createdMealId);
  }
  return saved;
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
