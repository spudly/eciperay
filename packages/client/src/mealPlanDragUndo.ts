import type {
  MealDetail,
  MealPlanDetail,
  MealPlanEntry,
  MealPlanInput,
  MealInput,
} from '@eciperay/types';

import {buildMealInputFromDetail, saveMealEdit} from './mealEditInputs.js';
import {mealPlanEntryClientKey} from './mealPlanInlineEdits.js';
import type {MealPlanDragOutcome} from './mealPlanDragOutcome.js';
import {saveMealPlanUndo, type MealPlanUndo} from './mealPlanUndo.js';

/**
 * Undo capture and restore for meal-content drag outcomes
 * (#931): the drags that write through the meals API as well
 * as the plan. The host captures with the FRESH meal details
 * it fetched for the drag, before any of the drag's writes
 * land; restore puts everything back in a loss-free order.
 */

type DragOutcome = Exclude<MealPlanDragOutcome, {kind: 'planEdit'}>;

type CaptureArgs = {
  plan: MealPlanDetail;
  outcome: DragOutcome;
  meals: readonly MealDetail[];
  createdMealId?: string;
};

const copyMealSnapshot = (meal: MealDetail): MealDetail => ({
  ...meal,
  members: meal.members.map(member => ({...member})),
  ingredients: meal.ingredients.map(ingredient => ({...ingredient})),
});

const entryFor = (plan: MealPlanDetail, clientKey: string) =>
  plan.entries.find(
    candidate => mealPlanEntryClientKey(candidate) === clientKey,
  );

const snapshotFor = (args: CaptureArgs, mealId: string) =>
  args.meals.find(meal => meal.id === mealId);

const memberOf = (meal: MealDetail | undefined, recipeId: string) =>
  meal?.members.find(candidate => candidate.recipeId === recipeId);

const captureRecipeEntryToMeal = (
  args: CaptureArgs,
  outcome: Extract<DragOutcome, {kind: 'recipeEntryToMeal'}>,
): MealPlanUndo | null => {
  const recipeEntry = entryFor(args.plan, outcome.entryClientKey);
  const mealEntry = entryFor(args.plan, outcome.mealEntryClientKey);
  if (recipeEntry?.type !== 'recipe' || mealEntry?.type !== 'meal') {
    return null;
  }
  const meal = snapshotFor(args, mealEntry.mealId);
  if (!meal) {
    return null;
  }
  return {
    entries: [...args.plan.entries],
    message: `Moved “${recipeEntry.title}”`,
    meals: [copyMealSnapshot(meal)],
  };
};

const captureMemberMove = (
  args: CaptureArgs,
  outcome: Extract<DragOutcome, {kind: 'memberMove'}>,
): MealPlanUndo | null => {
  const sourceEntry = entryFor(args.plan, outcome.sourceEntryClientKey);
  const targetEntry = entryFor(args.plan, outcome.targetEntryClientKey);
  if (sourceEntry?.type !== 'meal' || targetEntry?.type !== 'meal') {
    return null;
  }
  const source = snapshotFor(args, sourceEntry.mealId);
  const target = snapshotFor(args, targetEntry.mealId);
  const member = memberOf(source, outcome.recipeId);
  if (!source || !target || !member) {
    return null;
  }
  // Restore order [source, target]: undo puts the member back
  // in the source before removing it from the target, so it is
  // transiently in both meals, never in neither.
  return {
    entries: [...args.plan.entries],
    message: `Moved “${member.title}”`,
    meals: [copyMealSnapshot(source), copyMealSnapshot(target)],
    restorePlanEntries: false,
  };
};

const captureMemberToDay = (
  args: CaptureArgs,
  outcome: Extract<DragOutcome, {kind: 'memberToDay'}>,
): MealPlanUndo | null => {
  const sourceEntry = entryFor(args.plan, outcome.sourceEntryClientKey);
  if (sourceEntry?.type !== 'meal' || !args.createdMealId) {
    return null;
  }
  const source = snapshotFor(args, sourceEntry.mealId);
  const member = memberOf(source, outcome.recipeId);
  if (!source || !member) {
    return null;
  }
  return {
    entries: [...args.plan.entries],
    message: `Moved “${member.title}”`,
    meals: [copyMealSnapshot(source)],
    createdMealId: args.createdMealId,
  };
};

/**
 * Capture the undo for one meal-content drag outcome, or null
 * when the drag's entries or meals cannot be found (a stale
 * drag the host's own guards will also drop). For
 * `memberToDay` the host calls this after creating the
 * wrapped meal and passes `createdMealId`.
 */
export const captureMealPlanDragUndo = (
  args: CaptureArgs,
): MealPlanUndo | null => {
  if (args.outcome.kind === 'recipeEntryToMeal') {
    return captureRecipeEntryToMeal(args, args.outcome);
  }
  if (args.outcome.kind === 'memberMove') {
    return captureMemberMove(args, args.outcome);
  }
  return captureMemberToDay(args, args.outcome);
};

type SaveArgs = {
  plan: MealPlanDetail;
  undo: MealPlanUndo;
  putPlan: (id: string, input: MealPlanInput) => Promise<MealPlanDetail>;
  refetchPlan: (id: string) => Promise<MealPlanDetail>;
  putMeal: (id: string, input: MealInput) => Promise<MealDetail>;
  refetchMeal: (id: string) => Promise<MealDetail>;
  deleteMeal: (id: string) => Promise<unknown>;
};

const restoreMealSnapshots = async (args: SaveArgs): Promise<void> => {
  for (const snapshot of args.undo.meals ?? []) {
    // The snapshot's contents ride on the fresh meal's
    // concurrency token, so a 409 retry restores the snapshot,
    // not the post-drag contents.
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
};

/**
 * Restore a captured drag undo: plan entries first (skipped
 * for a member move, which changed none — this re-adds a
 * dragged recipe entry and detaches a wrapped meal before it
 * is deleted), then each meal snapshot, then delete the meal
 * a wrap-to-day drag created. Returns the saved plan when the
 * plan was restored, else null.
 */
export const saveMealPlanDragUndo = async (
  args: SaveArgs,
): Promise<MealPlanDetail | null> => {
  let saved: MealPlanDetail | null = null;
  if (args.undo.restorePlanEntries !== false) {
    saved = await saveMealPlanUndo({
      plan: args.plan,
      undo: args.undo,
      put: args.putPlan,
      refetch: args.refetchPlan,
    });
  }
  await restoreMealSnapshots(args);
  if (args.undo.createdMealId) {
    await args.deleteMeal(args.undo.createdMealId);
  }
  return saved;
};
