import type {ShoppingListLine} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  buildShoppingList,
  type ShoppingIngredientInput,
} from './buildShoppingList.js';
import {
  expandRecipeIngredients,
  loadComponentRecipeMap,
  resolverFromComponentMap,
} from './expandComponentIngredients.js';
import {loadMealPlanDetail} from './loadMealPlanDetail.js';
import {loadAccessibleRecipe} from './mealRecipeAccess.js';

type QueryFn = typeof defaultQuery;

const INGREDIENTS_SQL = `
  select id, name, quantity, unit, is_optional, kind, component_recipe_id,
         sort_order
  from ingredients
  where recipe_version_id = $1
  order by sort_order asc
`;

type IngredientRow = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  is_optional: boolean;
  kind?: string | null;
  component_recipe_id?: string | null;
  sort_order?: number | null;
};

type RecipeForShopping = {id: string; servings: number};

/**
 * Pushes one recipe's rows into the shopping inputs (#1063 tranche 2):
 * a recipe with component references is expanded through the ONE
 * expansion function first — its rows arrive already scaled by the
 * servings-to-cook, so the aggregator must not scale them again (its
 * per-row scale is neutralized by passing servings = recipeServings;
 * only the plan entry's repeat count still multiplies, which expansion
 * never applied). Expanded lines carry their component as provenance.
 * A recipe without references keeps the legacy path untouched.
 */
const pushRecipeIngredients = async (
  rows: IngredientRow[],
  recipe: RecipeForShopping,
  targetServings: number,
  quantityMultiplier: number,
  source: ShoppingIngredientInput['source'],
  userId: string,
  queryFn: QueryFn,
  ingredients: ShoppingIngredientInput[],
): Promise<void> => {
  const hasComponentRows = rows.some(
    row => (row.kind ?? 'ingredient') === 'recipe',
  );
  if (!hasComponentRows) {
    for (const row of rows) {
      ingredients.push({
        name: row.name,
        quantity: row.quantity,
        unit: row.unit,
        isOptional: row.is_optional,
        servings: targetServings,
        recipeServings: recipe.servings,
        quantityMultiplier,
        source,
      });
    }
    return;
  }
  const componentRows = rows.map(row => ({
    id: row.id,
    sortOrder: row.sort_order ?? 0,
    kind: row.kind ?? 'ingredient',
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    notes: null,
    isOptional: row.is_optional,
    componentRecipeId: row.component_recipe_id ?? null,
  }));
  const components = await loadComponentRecipeMap(
    componentRows,
    userId,
    queryFn,
  );
  const expanded = expandRecipeIngredients(
    {id: recipe.id, servings: recipe.servings, ingredients: componentRows},
    targetServings,
    resolverFromComponentMap(components),
  );
  for (const line of expanded) {
    // Headings buy nothing and unavailable components have nothing to
    // buy — both drop out here; the parent page is where the
    // placeholder renders.
    if (line.kind !== 'ingredient') {
      continue;
    }
    ingredients.push({
      name: line.name,
      quantity: line.quantity,
      unit: line.unit,
      isOptional: line.isOptional,
      servings: recipe.servings,
      recipeServings: recipe.servings,
      quantityMultiplier,
      source: {
        ...source,
        componentTitle: line.viaComponent?.title ?? null,
      },
    });
  }
};

const MEAL_RECIPES_SQL = `
  select recipe_id, servings
  from meal_recipes
  where meal_id = $1
  order by sort_order asc
`;

const MEAL_INGREDIENTS_SQL = `
  select name, quantity, unit, servings
  from meal_ingredients
  where meal_id = $1
  order by sort_order asc
`;

export const buildPlanShoppingList = async (
  planId: string,
  userId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<{lines: ShoppingListLine[]} | {error: string; status: number}> => {
  const plan = await loadMealPlanDetail(planId, userId, queryFn);
  if (!plan) {
    return {error: 'Meal plan not found', status: 404};
  }

  const ingredients: ShoppingIngredientInput[] = [];

  for (const entry of plan.entries) {
    if (entry.type === 'meal') {
      const mealRecipesResult = await queryFn(MEAL_RECIPES_SQL, [entry.mealId]);
      const mealRecipes = mealRecipesResult.rows as {
        recipe_id: string;
        servings: number;
      }[];
      // Direct ingredients (#362) are things to buy too: they join the
      // list at their entered quantity, scaled only by how many times
      // the plan includes the meal (their quantity already covers the
      // entry's servings-to-cook (#363), so no servings scaling
      // applies — shopping follows what is cooked, not what is eaten).
      const mealIngredientsResult = await queryFn(MEAL_INGREDIENTS_SQL, [
        entry.mealId,
      ]);
      const mealIngredientRows = mealIngredientsResult.rows as {
        name: string;
        quantity: number | null;
        unit: string | null;
        servings: number;
      }[];
      for (const row of mealIngredientRows) {
        // A direct ingredient with servings-to-cook 0 is a leftover
        // (#540): nothing is cooked, so nothing is bought for it,
        // however many servings are eaten.
        if (row.servings === 0) {
          continue;
        }
        ingredients.push({
          name: row.name,
          quantity: row.quantity,
          unit: row.unit,
          isOptional: false,
          servings: 1,
          recipeServings: 1,
          quantityMultiplier: entry.quantity,
          source: {
            mealId: entry.mealId,
            mealTitle: entry.title,
            recipeId: null,
            recipeTitle: null,
          },
        });
      }
      for (const mealRecipe of mealRecipes) {
        // A meal member with servings-to-cook 0 is a leftover (#540).
        if (mealRecipe.servings === 0) {
          continue;
        }
        const recipe = await loadAccessibleRecipe(
          mealRecipe.recipe_id,
          userId,
          queryFn,
        );
        if (!recipe) {
          continue;
        }
        const ingredientResult = await queryFn(INGREDIENTS_SQL, [
          recipe.version_id,
        ]);
        const rows = ingredientResult.rows as IngredientRow[];
        // Shopping scales by servings-to-cook (#363): meal_recipes
        // `servings` is the cook column.
        await pushRecipeIngredients(
          rows,
          recipe,
          mealRecipe.servings,
          entry.quantity,
          {
            mealId: entry.mealId,
            mealTitle: entry.title,
            recipeId: recipe.id,
            recipeTitle: recipe.title,
          },
          userId,
          queryFn,
          ingredients,
        );
      }
      continue;
    }

    if (entry.accessLost) {
      continue;
    }
    // Leftover entries cook nothing (#540): they contribute no
    // ingredients to buy, however many servings are eaten.
    if (entry.servingsToCook === 0) {
      continue;
    }
    const recipe = await loadAccessibleRecipe(entry.recipeId, userId, queryFn);
    if (!recipe) {
      continue;
    }
    const ingredientResult = await queryFn(INGREDIENTS_SQL, [
      recipe.version_id,
    ]);
    const rows = ingredientResult.rows as IngredientRow[];
    // Shopping scales by servings-to-cook (#363), never by eat.
    await pushRecipeIngredients(
      rows,
      recipe,
      entry.servingsToCook,
      entry.quantity,
      {
        mealId: null,
        mealTitle: null,
        recipeId: recipe.id,
        recipeTitle: recipe.title,
      },
      userId,
      queryFn,
      ingredients,
    );
  }

  return {lines: buildShoppingList(ingredients)};
};
