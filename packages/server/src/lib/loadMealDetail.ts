import type {
  AggregatedNutrition,
  MealDetail,
  MealIngredientMember,
  MealRecipeMember,
} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {aggregateRecipePortionsNutrition} from './aggregateRecipePortionsNutrition.js';
import {
  loadAccessibleRecipe,
  loadRecipeRowIgnoringAccess,
  type AccessibleRecipeRow,
} from './mealRecipeAccess.js';
import {canReadRecipe, toRecipeAccessRecord} from './recipeAccess.js';
import {userHasShareAccess} from './shareGrant.js';

type QueryFn = typeof defaultQuery;

const MEAL_SQL = `
  select id, user_id, title, notes, created_at, updated_at
  from meals
  where id = $1 and user_id = $2
`;

const MEAL_RECIPES_SQL = `
  select meal_id, recipe_id, sort_order, servings, servings_to_eat
  from meal_recipes
  where meal_id = $1
  order by sort_order asc, recipe_id asc
`;

const MEAL_INGREDIENTS_SQL = `
  select meal_id, name, quantity, unit, servings, servings_to_eat, sort_order,
         calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
         prepared_weight_g, satiety_score, nutrition_status
  from meal_ingredients
  where meal_id = $1
  order by sort_order asc, name asc
`;

type MealRow = {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  // node-postgres returns timestamptz columns as JS Date objects; the
  // detail type declares strings, so both representations are admitted
  // here and normalized in loadMealDetail (see timestampString).
  created_at: string | Date;
  updated_at: string | Date;
};

/**
 * Normalize a timestamptz value to the ISO string the detail types declare. A
 * timestamp's instant is unambiguous, so `toISOString()` is the correct
 * conversion for Date instances.
 */
const timestampString = (value: string | Date): string =>
  value instanceof Date ? value.toISOString() : value;

type MealRecipeRow = {
  meal_id: string;
  recipe_id: string;
  sort_order: number;
  servings: number;
  // numeric since #541: node-postgres returns numeric columns as
  // strings, so the stored value may arrive as e.g. "0.5".
  servings_to_eat: number | string;
};

type MealIngredientRow = {
  meal_id: string;
  name: string;
  // node-postgres returns numeric/double columns as numbers for
  // double precision; quantity is a double precision column (021).
  quantity: number | null;
  unit: string | null;
  servings: number;
  // numeric since #541 (see MealRecipeRow): may arrive as a string.
  servings_to_eat: number | string;
  sort_order: number;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  prepared_weight_g: number | null;
  satiety_score: number | null;
  nutrition_status: string | null;
};

/**
 * Parse a servings_to_eat value to the number the detail types declare (#541):
 * the column is numeric, which node-postgres returns as a string ("0", "0.5").
 * A missing value (pre-023 data shape) reads as eat = cook, matching the
 * migration's backfill — note a stored "0" is a real value (eats none), never a
 * fallback trigger.
 */
const eatServings = (
  value: number | string | null | undefined,
  servingsToCook: number,
): number => (value === null || value === undefined
    ? servingsToCook
    : Number(value));

const toIngredientMember = (row: MealIngredientRow): MealIngredientMember => ({
  name: row.name,
  quantity: row.quantity,
  unit: row.unit,
  sortOrder: row.sort_order,
  servingsToCook: row.servings,
  servingsToEat: eatServings(row.servings_to_eat, row.servings),
  satietyScore: row.satiety_score,
  nutritionStatus:
    (row.nutrition_status as MealIngredientMember['nutritionStatus']) ?? null,
  calories: row.calories,
  proteinG: row.protein_g,
  carbsG: row.carbs_g,
  fatG: row.fat_g,
  fiberG: row.fiber_g,
  sugarG: row.sugar_g,
  sodiumMg: row.sodium_mg,
  preparedWeightG: row.prepared_weight_g,
});

const toMember = (
  row: MealRecipeRow,
  recipe: AccessibleRecipeRow | null,
  accessLost: boolean,
): MealRecipeMember => ({
  recipeId: row.recipe_id,
  sortOrder: row.sort_order,
  servingsToCook: row.servings,
  servingsToEat: eatServings(row.servings_to_eat, row.servings),
  title: recipe?.title ?? 'Unavailable recipe',
  imageUrl: recipe?.image_url ?? null,
  recipeServings: recipe?.servings ?? row.servings,
  accessLost,
  satietyScore: accessLost ? null : (recipe?.satiety_score ?? null),
  nutritionStatus: accessLost
    ? null
    : ((recipe?.nutrition_status as MealRecipeMember['nutritionStatus']) ??
      null),
  calories: accessLost ? null : (recipe?.calories ?? null),
  proteinG: accessLost ? null : (recipe?.protein_g ?? null),
  carbsG: accessLost ? null : (recipe?.carbs_g ?? null),
  fatG: accessLost ? null : (recipe?.fat_g ?? null),
  fiberG: accessLost ? null : (recipe?.fiber_g ?? null),
});

export const nutritionFromMembers = (
  members: MealRecipeMember[],
  recipesById: Map<string, AccessibleRecipeRow>,
  ingredients: MealIngredientMember[] = [],
): AggregatedNutrition =>
  aggregateRecipePortionsNutrition([
    ...members.map(member => {
      const recipe = recipesById.get(member.recipeId);
      return {
        // Meal nutrition is what the owner eats (#363): scale by
        // servings-to-eat, not by what was cooked.
        servings: member.servingsToEat,
        recipeServings: member.recipeServings,
        calories: recipe?.calories ?? null,
        proteinG: recipe?.protein_g ?? null,
        carbsG: recipe?.carbs_g ?? null,
        fatG: recipe?.fat_g ?? null,
        fiberG: recipe?.fiber_g ?? null,
        sugarG: recipe?.sugar_g ?? null,
        sodiumMg: recipe?.sodium_mg ?? null,
        preparedWeightG: recipe?.prepared_weight_g ?? null,
        nutritionStatus: recipe?.nutrition_status ?? null,
        accessLost: member.accessLost,
      };
    }),
    // Direct ingredients (#362): stored macros are per serving (the
    // recipe shape), estimated at the entry's servings-to-cook, so an
    // entry contributes per-serving × its servings-to-eat (#363). Its
    // stored prepared weight covers the whole cooked entry, so the
    // portion's recipeServings is its servings-to-cook and the weight
    // scales proportionally (eat / cook). Cook 0 = leftovers (#540):
    // saveMeal estimates nutrition on the servings-to-eat basis in
    // that case, so the basis here is servings-to-eat too — it stays
    // positive, the portion stays ready-eligible, and the weight
    // scales eat / eat = the whole entry.
    ...ingredients.map(ingredient => ({
      servings: ingredient.servingsToEat,
      recipeServings:
        ingredient.servingsToCook > 0
          ? ingredient.servingsToCook
          : ingredient.servingsToEat > 0
            ? ingredient.servingsToEat
            : 1,
      calories: ingredient.calories,
      proteinG: ingredient.proteinG,
      carbsG: ingredient.carbsG,
      fatG: ingredient.fatG,
      fiberG: ingredient.fiberG,
      sugarG: ingredient.sugarG,
      sodiumMg: ingredient.sodiumMg,
      preparedWeightG: ingredient.preparedWeightG,
      nutritionStatus: ingredient.nutritionStatus,
    })),
  ]);

export const loadMealDetail = async (
  mealId: string,
  userId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<MealDetail | null> => {
  const mealResult = await queryFn(MEAL_SQL, [mealId, userId]);
  const meal = mealResult.rows[0] as MealRow | undefined;
  if (!meal) {
    return null;
  }

  const membersResult = await queryFn(MEAL_RECIPES_SQL, [mealId]);
  const memberRows = membersResult.rows as MealRecipeRow[];
  const ingredientsResult = await queryFn(MEAL_INGREDIENTS_SQL, [mealId]);
  const ingredients = (ingredientsResult.rows as MealIngredientRow[]).map(
    toIngredientMember,
  );
  const recipesById = new Map<string, AccessibleRecipeRow>();
  const members: MealRecipeMember[] = [];

  for (const row of memberRows) {
    const accessible = await loadAccessibleRecipe(
      row.recipe_id,
      userId,
      queryFn,
    );
    if (accessible) {
      recipesById.set(row.recipe_id, accessible);
      members.push(toMember(row, accessible, false));
      continue;
    }
    const raw = await loadRecipeRowIgnoringAccess(row.recipe_id, queryFn);
    if (raw) {
      recipesById.set(row.recipe_id, raw);
    }
    const hasShareGrant = await userHasShareAccess(
      row.recipe_id,
      userId,
      queryFn,
    );
    const accessLost = raw
      ? !canReadRecipe(toRecipeAccessRecord(raw), {userId, hasShareGrant})
      : true;
    members.push(toMember(row, raw, accessLost));
  }

  const nutrition = nutritionFromMembers(members, recipesById, ingredients);

  return {
    id: meal.id,
    userId: meal.user_id,
    title: meal.title,
    notes: meal.notes,
    // Member count covers both kinds of member (#362): a direct-only
    // meal is not a zero-member meal.
    memberCount: members.length + ingredients.length,
    // Recipe-only count (#498): surfaces that label the count "recipes"
    // must not fold direct ingredients into it.
    recipeCount: members.length,
    nutrition,
    createdAt: timestampString(meal.created_at),
    updatedAt: timestampString(meal.updated_at),
    members,
    ingredients,
  };
};

export const listMealsForUser = async (
  userId: string,
  queryFn: QueryFn = defaultQuery,
) => {
  const result = await queryFn(
    `select id from meals where user_id = $1 order by updated_at desc`,
    [userId],
  );
  const meals = [];
  for (const row of result.rows as {id: string}[]) {
    const detail = await loadMealDetail(row.id, userId, queryFn);
    if (detail) {
      const {members: _members, ingredients: _ingredients, ...summary} = detail;
      meals.push(summary);
    }
  }
  return meals;
};
