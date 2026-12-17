import type {IngredientNutrition} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  roundNutritionWhole,
  roundNutritionOneDecimal,
} from './nutrition/roundNutrition.js';
import {unitToGrams} from './nutrition/unitToGrams.js';

type QueryFn = typeof defaultQuery;

/**
 * Per-ingredient nutrition contributions for #1275: the recipe detail
 * shows each ingredient's calories and net carbs so a wrong or partial
 * total is visible at a glance. Computed from the SAME inputs the
 * totals pipeline uses — the ingredient's linked `ingredient_nutrition`
 * per-100g cache row (#1051) scaled by unitToGrams(quantity, unit) —
 * divided by the version's servings, so a row's numbers are on exactly
 * the basis the stored per-serving totals are presented on, rounded
 * with the #1271 label rounding.
 *
 * An ingredient the totals pipeline would skip (no linked cache row,
 * no gram conversion, or missing calories/carbs) is returned with
 * counted:false — the detail must mark it "not counted" rather than
 * silently showing nothing or 0 (#1276). When fiber is unknown the
 * ingredient still counts for calories, but netCarbsG is null: net
 * carbs are unknown, never silently equated with total carbs.
 *
 * Heading rows carry no nutrition and component ('recipe') rows are
 * omitted: a component's contribution enters the totals through its
 * expanded ingredients, not through the reference row itself, so
 * labelling the reference row either way would misstate it.
 */
export type PerIngredientRow = {
  id: string;
  kind?: string | null;
  name: string;
  quantity: number | string | null;
  unit: string | null;
  caloriesKcal: number | null;
  carbsG: number | null;
  fiberG: number | null;
};

const coerceQuantity = (quantity: number | string | null): number | null => {
  if (quantity === null) {
    return null;
  }
  const value = typeof quantity === 'number' ? quantity : Number(quantity);
  return Number.isFinite(value) ? value : null;
};

export const computePerIngredientNutrition = (
  rows: PerIngredientRow[],
  servings: number,
): IngredientNutrition[] => {
  if (servings <= 0) {
    return [];
  }
  const result: IngredientNutrition[] = [];
  for (const row of rows) {
    if (row.kind === 'heading' || row.kind === 'recipe') {
      continue;
    }
    const grams = unitToGrams(
      coerceQuantity(row.quantity),
      row.unit,
      row.name,
    );
    if (grams === null || row.caloriesKcal === null || row.carbsG === null) {
      result.push({
        ingredientId: row.id,
        counted: false,
        calories: null,
        netCarbsG: null,
      });
      continue;
    }
    const scale = grams / 100 / servings;
    result.push({
      ingredientId: row.id,
      counted: true,
      calories: roundNutritionWhole(row.caloriesKcal * scale),
      netCarbsG:
        row.fiberG === null
          ? null
          : roundNutritionOneDecimal((row.carbsG - row.fiberG) * scale),
    });
  }
  return result;
};

export const GET_PER_INGREDIENT_NUTRITION_SQL = `
  select i.id, i.kind, i.name, i.quantity, i.unit,
         n.calories_kcal as "caloriesKcal",
         n.carbs_g as "carbsG",
         n.fiber_g as "fiberG"
  from ingredients i
  left join ingredient_nutrition n on n.id = i.nutrition_id
  where i.recipe_version_id = $1
  order by i.sort_order
`;

type DbPerIngredientRow = {
  id: string;
  kind?: string | null;
  name: string;
  quantity: number | string | null;
  unit: string | null;
  calorieskcal?: number | null;
  carbsg?: number | null;
  fiberg?: number | null;
  caloriesKcal?: number | null;
  carbsG?: number | null;
  fiberG?: number | null;
};

/**
 * Loads a version's per-ingredient contributions. node-pg returns the
 * unquoted aliases lowercased, so both spellings are read.
 */
export const fetchPerIngredientNutrition = async (
  versionId: string,
  servings: number,
  queryFn: QueryFn = defaultQuery,
): Promise<IngredientNutrition[]> => {
  const result = await queryFn(GET_PER_INGREDIENT_NUTRITION_SQL, [versionId]);
  const rows = (result.rows as DbPerIngredientRow[]).map(row => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    caloriesKcal: row.caloriesKcal ?? row.calorieskcal ?? null,
    carbsG: row.carbsG ?? row.carbsg ?? null,
    fiberG: row.fiberG ?? row.fiberg ?? null,
  }));
  return computePerIngredientNutrition(rows, servings);
};
