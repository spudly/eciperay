import {
  formatScaledIngredientLine,
  sortIngredientsByOrder,
} from '@eciperay/client/recipeScaling';
import type {
  Ingredient,
  MealCookPlan,
  MealTimelineStepIngredients,
} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  buildMealTimeline,
  type TimelineInstructionInput,
} from './buildMealTimeline.js';
import {loadMealDetail} from './loadMealDetail.js';
import {loadAccessibleRecipe} from './mealRecipeAccess.js';
import {ensureRecipeStepTiming} from './refreshRecipeStepTiming.js';

type QueryFn = typeof defaultQuery;

export const resolveMealCookTimingStatus = (
  failedCount: number,
  readyCount: number,
  memberCount: number,
): MealCookPlan['timingStatus'] => {
  if (failedCount === 0 && readyCount === memberCount) {
    return 'ready';
  }
  if (failedCount === memberCount) {
    return 'failed';
  }
  return 'partial';
};

const INSTRUCTIONS_SQL = `
  select id, step_number, kind, body, estimated_duration_min,
         ingredient_references
  from instructions
  where recipe_version_id = $1
  order by step_number asc
`;

const INGREDIENTS_SQL = `
  select id, name, quantity, unit, sort_order, kind
  from ingredients
  where recipe_version_id = $1
  order by sort_order asc
`;

/**
 * Panel headings for a step's scaled ingredients (#963): the same
 * copy recipe cook mode passes to its per-step panels (#643) — the
 * hosts localize those panels client-side, but the meal plan is
 * composed server-side, so the headings ride the plan in the
 * en-US wording the recipe hosts use by default.
 */
const MEAL_STEP_INGREDIENTS_HEADING = 'For this step';
const MEAL_MISE_EN_PLACE_HEADING = 'Mise en place';

type IngredientRow = {
  id: string;
  name: string;
  // pg returns numeric columns as strings; coerced in the loader below.
  quantity: number | string | null;
  unit: string | null;
  sort_order: number;
  kind?: string;
};

type InstructionRow = {
  id: string;
  step_number: number;
  kind?: string;
  body: string;
  estimated_duration_min: number | null;
  ingredient_references?: string[] | null;
};

type IngredientLine = Pick<
  Ingredient,
  'id' | 'name' | 'quantity' | 'unit' | 'sortOrder'
>;

const panelFor = (
  panelIngredients: IngredientLine[],
  heading: string,
  scaleFactor: number,
): MealTimelineStepIngredients | null =>
  panelIngredients.length === 0
    ? null
    : {
        heading,
        lines: panelIngredients.map(ingredient =>
          formatScaledIngredientLine(ingredient, scaleFactor),
        ),
      };

/**
 * Compose one member recipe's per-step ingredients panels (#963),
 * mirroring the recipe cook mode computation (`buildCookingModeSteps`
 * in @eciperay/client, #643) at the meal's servings-to-cook scale:
 *
 * - A recipe with NO stored links at all returns a map with no entry
 *   for any step, so its timeline steps carry no `ingredients` field
 *   (exactly the recipe-mode absent-field case).
 * - Once a recipe has any links, every step gets an entry: a step
 *   shows only its referenced ingredients (scaled, in ingredient sort
 *   order), and a step referencing nothing gets an explicit null.
 * - The recipe's unreferenced ingredients gather on its FIRST step
 *   under the mise en place heading, alongside that step's own.
 * - Heading ingredient rows never appear in a panel, and references
 *   naming no ingredient of the version are ignored.
 */
export const buildMealStepIngredients = (
  instructions: Pick<InstructionRow, 'id' | 'ingredient_references'>[],
  ingredientRows: IngredientRow[],
  scaleFactor: number,
): Map<string, MealTimelineStepIngredients | null> => {
  const orderedIngredients: IngredientLine[] = sortIngredientsByOrder(
    ingredientRows
      .filter(row => row.kind !== 'heading')
      .map(row => ({
        id: row.id,
        sortOrder: row.sort_order,
        name: row.name,
        quantity: row.quantity === null ? null : Number(row.quantity),
        unit: row.unit,
      })),
  );
  const byId = new Map(
    orderedIngredients.map(ingredient => [ingredient.id, ingredient]),
  );
  const referencedIds = new Set(
    instructions.flatMap(instruction =>
      (instruction.ingredient_references ?? []).filter(id => byId.has(id)),
    ),
  );
  const panels = new Map<string, MealTimelineStepIngredients | null>();
  if (referencedIds.size === 0) {
    return panels;
  }
  const unreferenced = orderedIngredients.filter(
    ingredient => !referencedIds.has(ingredient.id),
  );
  instructions.forEach((instruction, index) => {
    const own = orderedIngredients.filter(ingredient =>
      (instruction.ingredient_references ?? []).includes(ingredient.id),
    );
    if (index === 0 && unreferenced.length > 0) {
      const gatheredIds = new Set([
        ...own.map(ingredient => ingredient.id),
        ...unreferenced.map(ingredient => ingredient.id),
      ]);
      panels.set(
        instruction.id,
        panelFor(
          orderedIngredients.filter(ingredient =>
            gatheredIds.has(ingredient.id),
          ),
          MEAL_MISE_EN_PLACE_HEADING,
          scaleFactor,
        ),
      );
      return;
    }
    panels.set(
      instruction.id,
      panelFor(own, MEAL_STEP_INGREDIENTS_HEADING, scaleFactor),
    );
  });
  return panels;
};

export const buildMealCookPlan = async (
  mealId: string,
  userId: string,
  queryFn: QueryFn = defaultQuery,
  refresh = false,
): Promise<{plan: MealCookPlan} | {error: string; status: number}> => {
  const meal = await loadMealDetail(mealId, userId, queryFn);
  if (!meal) {
    return {error: 'Meal not found', status: 404};
  }
  if (meal.members.some(member => member.accessLost)) {
    return {
      error: 'One or more recipes in this meal are no longer accessible',
      status: 409,
    };
  }

  const timelineInputs: TimelineInstructionInput[] = [];
  let readyCount = 0;
  let failedCount = 0;

  for (const member of meal.members) {
    const recipe = await loadAccessibleRecipe(member.recipeId, userId, queryFn);
    if (!recipe) {
      return {
        error: 'One or more recipes in this meal are no longer accessible',
        status: 409,
      };
    }

    let timingFailed = false;
    try {
      await ensureRecipeStepTiming(
        recipe.version_id,
        recipe.step_timing_status,
        queryFn,
        refresh,
      );
    } catch {
      timingFailed = true;
    }

    const refreshed = await loadAccessibleRecipe(
      member.recipeId,
      userId,
      queryFn,
    );
    if (!refreshed) {
      return {
        error: 'One or more recipes in this meal are no longer accessible',
        status: 409,
      };
    }
    // Step timing is only an estimate overlay: a recipe whose timing is
    // not ready (generation failed or has not completed) still belongs in
    // the cook plan — its steps are included with whatever durations are
    // stored, defaulting to five minutes when none is. Dropping the
    // recipe here is what silently removed every recipe after the first
    // from multi-recipe meals (#346). The failure is still counted so
    // timingStatus reports the plan as partial/failed.
    if (timingFailed || refreshed.step_timing_status !== 'ready') {
      failedCount += 1;
    } else {
      readyCount += 1;
    }

    const instructionsResult = await queryFn(INSTRUCTIONS_SQL, [
      refreshed.version_id,
    ]);
    const instructionRows = (
      instructionsResult.rows as InstructionRow[]
    ).filter(
      // Heading rows (#896) are section markers, not cook steps: they
      // never enter the meal timeline.
      row => row.kind !== 'heading',
    );
    // Per-step ingredients (#963): load the version's ingredient lines
    // alongside its instructions and compose each step's panel at the
    // scale the meal cooks this member at (servings-to-cook over the
    // recipe's own servings).
    const ingredientsResult = await queryFn(INGREDIENTS_SQL, [
      refreshed.version_id,
    ]);
    const scaleFactor =
      refreshed.servings > 0
        ? member.servingsToCook / refreshed.servings
        : 1;
    const panels = buildMealStepIngredients(
      instructionRows,
      ingredientsResult.rows as IngredientRow[],
      scaleFactor,
    );
    for (const row of instructionRows) {
      timelineInputs.push({
        recipeId: member.recipeId,
        recipeTitle: refreshed.title,
        recipeSortOrder: member.sortOrder,
        instructionId: row.id,
        stepNumber: row.step_number,
        body: row.body,
        durationMin: row.estimated_duration_min ?? 5,
        ...(panels.has(row.id)
          ? {ingredients: panels.get(row.id) ?? null}
          : {}),
      });
    }
  }

  if (timelineInputs.length === 0) {
    return {error: 'Unable to build cook plan for this meal', status: 502};
  }

  const {totalDurationMin, steps} = buildMealTimeline(timelineInputs);
  const timingStatus = resolveMealCookTimingStatus(
    failedCount,
    readyCount,
    meal.members.length,
  );

  return {plan: {mealId, totalDurationMin, steps, timingStatus}};
};
