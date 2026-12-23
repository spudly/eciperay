import type {NutritionInfo, NutritionStatus} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  roundNullableOneDecimal,
  roundNullableWhole,
  roundNutritionOneDecimal,
  roundNutritionWhole,
} from './nutrition/roundNutrition.js';

type QueryFn = typeof defaultQuery;

export type VersionNutritionRow = {
  version_id: string;
  recipe_id: string;
  servings: number;
  title: string;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  prepared_weight_g: number | null;
  satiety_score: number | null;
  nutrition_status: NutritionStatus | null;
  nutrition_disclaimer: string | null;
  nutrition_updated_at: string | null;
  nutrition_has_ai_estimate?: boolean | null;
  nutrition_has_off?: boolean | null;
};

export type VersionIngredientRow = {
  id?: string;
  kind?: string;
  nutrition_id?: string | null;
  name: string;
  quantity: number | null;
  unit: string | null;
  // #1384: notes carry the garnish signal ("for decoration") the
  // nutrition refresh needs to default a quantity-less garnish line.
  notes?: string | null;
  // #1063 tranche 2: component rows carry their reference so the
  // nutrition pass can expand them into the component's ingredients.
  component_recipe_id?: string | null;
  sort_order?: number | null;
};

/**
 * Raw ingredient row as node-pg delivers it: `ingredients.quantity`
 * is a Postgres `numeric` column, and pg returns `numeric` values as
 * strings (no type parser is configured on the pool). The declared
 * `VersionIngredientRow` shape is only true after coercion — without
 * it, a string quantity fails the `Number.isFinite` guard in
 * unitToGrams, every ingredient is skipped as non-contributing, and
 * the refresh marks the recipe's nutrition failed (#1235).
 */
type RawVersionIngredientRow = Omit<VersionIngredientRow, 'quantity'> & {
  quantity: number | string | null;
};

const coerceQuantity = (quantity: number | string | null): number | null => {
  if (quantity === null) {
    return null;
  }
  const value = typeof quantity === 'number' ? quantity : Number(quantity);
  return Number.isFinite(value) ? value : null;
};

export const GET_VERSION_NUTRITION_SQL = `
  select rv.id as version_id, rv.recipe_id, rv.servings, rv.title,
         rv.calories, rv.protein_g, rv.carbs_g, rv.fat_g, rv.fiber_g,
         rv.sugar_g, rv.sodium_mg, rv.prepared_weight_g, rv.satiety_score,
         rv.nutrition_status, rv.nutrition_disclaimer, rv.nutrition_updated_at,
         rv.nutrition_has_ai_estimate, rv.nutrition_has_off
  from recipe_versions rv
  where rv.id = $1
`;

export const GET_VERSION_INGREDIENTS_SQL = `
  select i.id, i.kind, i.nutrition_id, i.name, i.quantity, i.unit,
         i.notes, i.component_recipe_id, i.sort_order
  from ingredients i
  where i.recipe_version_id = $1
  order by i.sort_order
`;

const LINK_INGREDIENT_NUTRITION_SQL = `
  update ingredients
  set nutrition_id = $2
  where id = $1
`;

export const SET_NUTRITION_PENDING_SQL = `
  update recipe_versions
  set nutrition_status = 'pending',
      nutrition_updated_at = now()
  where id = $1
`;

export const SET_NUTRITION_FAILED_SQL = `
  update recipe_versions
  set nutrition_status = 'failed',
      nutrition_updated_at = now()
  where id = $1
`;

export const UPDATE_VERSION_NUTRITION_SQL = `
  update recipe_versions
  set calories = $2,
      protein_g = $3,
      carbs_g = $4,
      fat_g = $5,
      fiber_g = $6,
      sugar_g = $7,
      sodium_mg = $8,
      prepared_weight_g = $9,
      satiety_score = $10,
      nutrition_status = $14,
      nutrition_disclaimer = $11,
      nutrition_has_ai_estimate = $12,
      nutrition_has_off = $13,
      nutrition_updated_at = now()
  where id = $1
`;

export const mapRowToNutritionInfo = (
  row: VersionNutritionRow,
): NutritionInfo | null => {
  if (
    (row.nutrition_status !== 'ready' && row.nutrition_status !== 'partial') ||
    typeof row.calories !== 'number' ||
    typeof row.protein_g !== 'number' ||
    typeof row.carbs_g !== 'number' ||
    typeof row.fat_g !== 'number' ||
    typeof row.prepared_weight_g !== 'number' ||
    typeof row.satiety_score !== 'number'
  ) {
    return null;
  }
  // Round at the mapping layer (#1271) so rows stored before the
  // storage-side rounding landed also serve label-style values.
  return {
    servings: row.servings,
    calories: roundNutritionWhole(row.calories),
    proteinG: roundNutritionOneDecimal(row.protein_g),
    carbsG: roundNutritionOneDecimal(row.carbs_g),
    fatG: roundNutritionOneDecimal(row.fat_g),
    fiberG: roundNullableOneDecimal(row.fiber_g),
    sugarG: roundNullableOneDecimal(row.sugar_g),
    sodiumMg: roundNullableWhole(row.sodium_mg),
    preparedWeightG: roundNutritionWhole(row.prepared_weight_g),
    disclaimer: row.nutrition_disclaimer ?? '',
    satietyScore: row.satiety_score,
    status: row.nutrition_status === 'partial' ? 'partial' : 'ready',
    containsAiEstimate: row.nutrition_has_ai_estimate ?? true,
    containsOffValues: row.nutrition_has_off ?? false,
  };
};

export const fetchVersionNutrition = async (
  versionId: string,
  queryFn: QueryFn,
): Promise<VersionNutritionRow | null> => {
  const result = await queryFn(GET_VERSION_NUTRITION_SQL, [versionId]);
  const row = result.rows[0] as VersionNutritionRow | undefined;
  return row ?? null;
};

export const fetchVersionIngredients = async (
  versionId: string,
  queryFn: QueryFn,
): Promise<VersionIngredientRow[]> => {
  const result = await queryFn(GET_VERSION_INGREDIENTS_SQL, [versionId]);
  return (result.rows as RawVersionIngredientRow[]).map(row => ({
    ...row,
    quantity: coerceQuantity(row.quantity),
  }));
};

export const linkIngredientNutrition = async (
  ingredientId: string,
  nutritionId: string,
  queryFn: QueryFn,
) => {
  await queryFn(LINK_INGREDIENT_NUTRITION_SQL, [ingredientId, nutritionId]);
};

export const markNutritionPending = async (
  versionId: string,
  queryFn: QueryFn,
) => {
  await queryFn(SET_NUTRITION_PENDING_SQL, [versionId]);
};

export const markNutritionFailed = async (
  versionId: string,
  queryFn: QueryFn,
) => {
  await queryFn(SET_NUTRITION_FAILED_SQL, [versionId]);
};
