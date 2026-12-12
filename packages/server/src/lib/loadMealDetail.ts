import type {
  AggregatedNutrition,
  MealDetail,
  MealIngredientMember,
  MealRecipeMember,
} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {aggregateRecipePortionsNutrition} from './aggregateRecipePortionsNutrition.js';
import type {AccessibleRecipeRow} from './mealRecipeAccess.js';
import {canReadRecipe, toRecipeAccessRecord} from './recipeAccess.js';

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
         prepared_weight_g, satiety_score, nutrition_status,
         nutrition_has_ai_estimate, nutrition_has_off
  from meal_ingredients
  where meal_id = $1
  order by sort_order asc, name asc
`;

const MEALS_FOR_USER_SQL = `
  select id, user_id, title, notes, created_at, updated_at
  from meals
  where user_id = $1
  order by updated_at desc
`;

const MEAL_RECIPES_ANY_SQL = `
  select meal_id, recipe_id, sort_order, servings, servings_to_eat
  from meal_recipes
  where meal_id = any($1)
  order by meal_id asc, sort_order asc, recipe_id asc
`;

const MEAL_INGREDIENTS_ANY_SQL = `
  select meal_id, name, quantity, unit, servings, servings_to_eat, sort_order,
         calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
         prepared_weight_g, satiety_score, nutrition_status,
         nutrition_has_ai_estimate, nutrition_has_off
  from meal_ingredients
  where meal_id = any($1)
  order by meal_id asc, sort_order asc, name asc
`;

// Same recipe projection as mealRecipeAccess's RECIPE_ACCESS_SQL, batched
// (#958): one query for every member recipe, however many there are.
const RECIPES_ANY_SQL = `
  select r.id, r.user_id, r.visibility, r.share_token_hash,
         rv.id as version_id, rv.servings, rv.title, rv.image_url,
         rv.calories, rv.protein_g, rv.carbs_g, rv.fat_g,
         rv.fiber_g, rv.sugar_g, rv.sodium_mg, rv.prepared_weight_g,
         rv.satiety_score, rv.nutrition_status, rv.step_timing_status,
         rv.nutrition_has_ai_estimate, rv.nutrition_has_off
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  where r.id = any($1)
`;

// Batched form of shareGrant's HAS_SHARE_ACCESS_SQL (#958): the recipe ids
// (of the ones asked about) this user can reach through either a per-recipe
// grant or a standing family grant from the recipe's owner.
const SHARE_ACCESS_ANY_SQL = `
  select granted.recipe_id as recipe_id
  from (
    select recipe_id from recipe_share_grants where user_id = $2
    union
    select recipes.id as recipe_id
    from family_share_grants fg
    join recipes on recipes.user_id = fg.owner_user_id
    where fg.recipient_user_id = $2
  ) granted
  where granted.recipe_id = any($1)
`;

export type MealRow = {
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

export type MealRecipeRow = {
  meal_id: string;
  recipe_id: string;
  sort_order: number;
  servings: number;
  // numeric since #541: node-postgres returns numeric columns as
  // strings, so the stored value may arrive as e.g. "0.5".
  servings_to_eat: number | string;
};

export type MealIngredientRow = {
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
  // #1051 provenance flags (migration 039); optional for older test doubles.
  nutrition_has_ai_estimate?: boolean | null;
  nutrition_has_off?: boolean | null;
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
  containsAiEstimate: row.nutrition_has_ai_estimate ?? true,
  containsOffValues: row.nutrition_has_off ?? false,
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
  containsAiEstimate: accessLost
    ? false
    : (recipe?.nutrition_has_ai_estimate ?? true),
  containsOffValues: accessLost
    ? false
    : (recipe?.nutrition_has_off ?? false),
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
        containsAiEstimate: member.accessLost
          ? false
          : (recipe?.nutrition_has_ai_estimate ?? true),
        containsOffValues: member.accessLost
          ? false
          : (recipe?.nutrition_has_off ?? false),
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
      containsAiEstimate: ingredient.containsAiEstimate ?? true,
      containsOffValues: ingredient.containsOffValues ?? false,
    })),
  ]);

export type BatchedRecipeAccess = {
  recipesById: Map<string, AccessibleRecipeRow>;
  canRead: (recipe: AccessibleRecipeRow) => boolean;
};

/**
 * Batched recipe access (#958): load every recipe row in ONE `any($1)`
 * query and every share grant in ONE more, however many recipe ids are
 * asked about — the #644 pattern. This replaces the per-member serial
 * chain (loadAccessibleRecipe, then loadRecipeRowIgnoringAccess +
 * userHasShareAccess on the fallback path), which cost ~2-3 sequential
 * round trips per member recipe. The access decision is the same one
 * those helpers made: a recipe is readable when canReadRecipe accepts
 * it given the user's share access, and the raw row is returned either
 * way so access-lost members keep their title/servings exactly as the
 * old fallback path produced them.
 */
export const loadBatchedRecipeAccess = async (
  recipeIds: string[],
  userId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<BatchedRecipeAccess> => {
  const recipesById = new Map<string, AccessibleRecipeRow>();
  const shareAccessRecipeIds = new Set<string>();
  const uniqueIds = [...new Set(recipeIds)];
  if (uniqueIds.length > 0) {
    const recipesResult = await queryFn(RECIPES_ANY_SQL, [uniqueIds]);
    for (const row of recipesResult.rows as AccessibleRecipeRow[]) {
      recipesById.set(row.id, row);
    }
    const shareResult = await queryFn(SHARE_ACCESS_ANY_SQL, [
      uniqueIds,
      userId,
    ]);
    for (const row of shareResult.rows as {recipe_id: string}[]) {
      shareAccessRecipeIds.add(row.recipe_id);
    }
  }
  return {
    recipesById,
    canRead: (recipe: AccessibleRecipeRow): boolean =>
      canReadRecipe(toRecipeAccessRecord(recipe), {
        userId,
        hasShareGrant: shareAccessRecipeIds.has(recipe.id),
      }),
  };
};

/**
 * Assemble one meal's detail from its already-fetched rows (#958): the
 * member/access/nutrition computation the old serial loadMealDetail
 * performed, unchanged — same toMember / toIngredientMember mapping and
 * the same nutritionFromMembers aggregation — so payloads stay
 * byte-identical.
 */
export const buildMealDetail = (
  meal: MealRow,
  memberRows: MealRecipeRow[],
  ingredientRows: MealIngredientRow[],
  access: BatchedRecipeAccess,
): MealDetail => {
  const ingredients = ingredientRows.map(toIngredientMember);
  const members: MealRecipeMember[] = memberRows.map(row => {
    const raw = access.recipesById.get(row.recipe_id) ?? null;
    const accessLost = raw ? !access.canRead(raw) : true;
    return toMember(row, raw, accessLost);
  });
  const nutrition = nutritionFromMembers(
    members,
    access.recipesById,
    ingredients,
  );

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

const groupByMealId = <T extends {meal_id: string}>(
  rows: T[],
): Map<string, T[]> => {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const rowsForMeal = grouped.get(row.meal_id);
    if (rowsForMeal) {
      rowsForMeal.push(row);
    } else {
      grouped.set(row.meal_id, [row]);
    }
  }
  return grouped;
};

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
  const ingredientRows = ingredientsResult.rows as MealIngredientRow[];
  // Member recipes load batched (#958): at most two queries (recipes +
  // share access) regardless of member count, instead of ~2-3 serial
  // queries per member.
  const access = await loadBatchedRecipeAccess(
    memberRows.map(row => row.recipe_id),
    userId,
    queryFn,
  );
  return buildMealDetail(meal, memberRows, ingredientRows, access);
};

export const listMealsForUser = async (
  userId: string,
  queryFn: QueryFn = defaultQuery,
) => {
  // Batched list (#958, the #644 pattern): a constant number of queries
  // (meals, members, ingredients, recipes, share access) regardless of
  // how many meals or members the user has — this used to call
  // loadMealDetail once per meal in a sequential loop, and each of those
  // loaded its member recipes serially in turn.
  const result = await queryFn(MEALS_FOR_USER_SQL, [userId]);
  const mealRows = result.rows as MealRow[];
  if (mealRows.length === 0) {
    return [];
  }
  const mealIds = mealRows.map(meal => meal.id);

  const membersResult = await queryFn(MEAL_RECIPES_ANY_SQL, [mealIds]);
  const memberRows = membersResult.rows as MealRecipeRow[];
  const memberRowsByMeal = groupByMealId(memberRows);
  const ingredientsResult = await queryFn(MEAL_INGREDIENTS_ANY_SQL, [mealIds]);
  const ingredientRowsByMeal = groupByMealId(
    ingredientsResult.rows as MealIngredientRow[],
  );
  const access = await loadBatchedRecipeAccess(
    memberRows.map(row => row.recipe_id),
    userId,
    queryFn,
  );

  return mealRows.map(meal => {
    const detail = buildMealDetail(
      meal,
      memberRowsByMeal.get(meal.id) ?? [],
      ingredientRowsByMeal.get(meal.id) ?? [],
      access,
    );
    const {members: _members, ingredients: _ingredients, ...summary} = detail;
    return summary;
  });
};
