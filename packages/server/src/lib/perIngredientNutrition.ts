import type {IngredientNutrition} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {garnishDefaultForIngredient} from './nutrition/garnishDefaults.js';
import {
  roundNutritionWhole,
  roundNutritionOneDecimal,
} from './nutrition/roundNutrition.js';
import {
  hasReferenceWeights,
  loadReferenceWeightsSafely,
  type ReferenceWeights,
} from './nutrition/referenceWeights.js';
import type {NutritionPortion} from './nutrition/types.js';
import {unitToGrams} from './nutrition/unitToGrams.js';

type QueryFn = typeof defaultQuery;

/**
 * Per-ingredient contributions for #1275, from the SAME inputs the
 * totals pipeline uses: the linked `ingredient_nutrition` per-100g
 * row (#1051) scaled by unitToGrams, divided by servings, rounded
 * per #1271. Skipped ingredients return counted:false (the detail
 * row renders no suffix for them, never 0); unknown fiber returns
 * netCarbsG null (unknown, not total carbs). Heading/component rows
 * are omitted.
 */
export type PerIngredientRow = {
  id: string;
  kind?: string | null;
  name: string;
  quantity: number | string | null;
  unit: string | null;
  notes?: string | null;
  caloriesKcal: number | null;
  carbsG: number | null;
  fiberG: number | null;
  /** Source/AI portions stored on the nutrition row (#1279/#1385). */
  portions?: NutritionPortion[] | null;
  portionsAreAiEstimate?: boolean;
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
  referenceWeights?: ReferenceWeights,
): IngredientNutrition[] => {
  if (servings <= 0) {
    return [];
  }
  const result: IngredientNutrition[] = [];
  for (const row of rows) {
    if (row.kind === 'heading' || row.kind === 'recipe') {
      continue;
    }
    // #1384: same garnish normalization as the totals refresh, so a
    // quantity-less garnish line shows as counted here too.
    const garnishDefault =
      coerceQuantity(row.quantity) === null
        ? garnishDefaultForIngredient(
            {
              name: row.name,
              quantity: null,
              notes: row.notes,
              kind: row.kind,
            },
            referenceWeights,
          )
        : null;
    const grams =
      garnishDefault?.grams ??
      unitToGrams(
        coerceQuantity(row.quantity),
        row.unit,
        row.name,
        row.portions ?? null,
        row.portionsAreAiEstimate ?? false,
        referenceWeights,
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

const GET_PER_INGREDIENT_NUTRITION_SQL = `
  select i.id, i.kind, i.name, i.quantity, i.unit, i.notes,
         n.calories_kcal as "caloriesKcal",
         n.carbs_g as "carbsG",
         n.fiber_g as "fiberG",
         n.portions as "portions",
         n.portions_ai_estimate as "portionsAiEstimate"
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
  notes?: string | null;
  calorieskcal?: number | null;
  carbsg?: number | null;
  fiberg?: number | null;
  caloriesKcal?: number | null;
  carbsG?: number | null;
  fiberG?: number | null;
  portions?: unknown;
  portionsAiEstimate?: boolean | null;
  portionsaiestimate?: boolean | null;
};

const parsePortions = (value: unknown): NutritionPortion[] => {
  const list: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter(
    (portion): portion is NutritionPortion =>
      typeof portion === 'object' &&
      portion !== null &&
      typeof (portion as {label?: unknown}).label === 'string' &&
      typeof (portion as {grams?: unknown}).grams === 'number',
  );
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
    notes: row.notes,
    caloriesKcal: row.caloriesKcal ?? row.calorieskcal ?? null,
    carbsG: row.carbsG ?? row.carbsg ?? null,
    fiberG: row.fiberG ?? row.fiberg ?? null,
    portions: parsePortions(row.portions),
    portionsAreAiEstimate:
      (row.portionsAiEstimate ?? row.portionsaiestimate ?? false) === true,
  }));
  const initial = computePerIngredientNutrition(rows, servings);
  // DB reference weights (#1382): only pay the extra query when a
  // line that has nutrition values still could not be counted.
  const needsWeights = initial.some(
    (entry, index) =>
      !entry.counted &&
      rows[index]?.caloriesKcal !== null &&
      rows[index]?.caloriesKcal !== undefined,
  );
  if (!needsWeights) {
    return initial;
  }
  const referenceWeights = await loadReferenceWeightsSafely(queryFn);
  return hasReferenceWeights(referenceWeights)
    ? computePerIngredientNutrition(rows, servings, referenceWeights)
    : initial;
};
