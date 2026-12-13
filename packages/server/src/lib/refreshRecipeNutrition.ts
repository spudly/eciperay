import type {NutritionInfo} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  buildNutritionDisclaimer,
  sumIngredientNutrition,
  type IngredientNutritionContribution,
} from './nutrition/calculateNutrition.js';
import {
  resolveIngredientNutrition,
  type ResolvedIngredientNutrition,
} from './nutrition/ingredientNutritionCache.js';
import {unitToGrams} from './nutrition/unitToGrams.js';
import {
  fetchVersionIngredients,
  fetchVersionNutrition,
  linkIngredientNutrition,
  mapRowToNutritionInfo,
  markNutritionFailed,
  markNutritionPending,
  UPDATE_VERSION_NUTRITION_SQL,
} from './nutritionQueries.js';
import {serverLog} from './posthogLogs.js';
import {calculateSatiety} from './satiety.js';

type QueryFn = typeof defaultQuery;

export type RefreshRecipeNutritionDeps = {
  /** Injectable for tests; defaults to the real cache resolver. */
  resolve?: (
    name: string,
    queryFn: QueryFn,
  ) => Promise<ResolvedIngredientNutrition>;
};

/**
 * Recipe nutrition as a deterministic sum of per-ingredient cached
 * values (#1051 calc rewiring): each ingredient resolves through the
 * USDA -> OFF -> AI-estimate cache chain — which re-checks stored
 * AI estimates against the real sources on every refresh, per the
 * self-upgrade rule — then contributes per-100g values x its
 * quantity converted to grams. The whole-recipe AI guess this
 * replaced is gone; the only AI involvement left is the cache's
 * one-time per-ingredient estimate tier.
 */
export const refreshRecipeNutrition = async (
  versionId: string,
  queryFn: QueryFn = defaultQuery,
  deps: RefreshRecipeNutritionDeps = {},
): Promise<NutritionInfo | null> => {
  const version = await fetchVersionNutrition(versionId, queryFn);
  if (!version) {
    return null;
  }

  await markNutritionPending(versionId, queryFn);

  try {
    const resolve = deps.resolve ?? resolveIngredientNutrition;
    const ingredients = await fetchVersionIngredients(versionId, queryFn);

    const contributions: IngredientNutritionContribution[] = [];
    // The same ingredient can appear twice in one recipe; resolve it
    // once per refresh so a stored estimate triggers at most one
    // self-upgrade re-check per calculation.
    const resolvedByName = new Map<string, ResolvedIngredientNutrition>();
    for (const ingredient of ingredients) {
      // #1063 tranche 1: 'recipe' rows are component references, not
      // plain ingredients — their nutrition contribution arrives via
      // component expansion (tranche 2), never by resolving the
      // component's name as if it were a food.
      if (ingredient.kind === 'heading' || ingredient.kind === 'recipe') {
        continue;
      }
      let resolved = resolvedByName.get(ingredient.name);
      if (!resolved) {
        resolved = await resolve(ingredient.name, queryFn);
        resolvedByName.set(ingredient.name, resolved);
      }
      if (ingredient.id && ingredient.nutrition_id !== resolved.row.id) {
        await linkIngredientNutrition(ingredient.id, resolved.row.id, queryFn);
      }
      contributions.push({
        values: resolved.row,
        grams: unitToGrams(ingredient.quantity, ingredient.unit),
        provenance: resolved.row.provenance,
      });
    }

    const totals = sumIngredientNutrition(contributions);
    if (totals.contributingCount === 0 || version.servings <= 0) {
      throw new Error(
        'No ingredient nutrition could be calculated for this recipe',
      );
    }

    const satiety = calculateSatiety({
      calories: totals.calories,
      protein: totals.proteinG,
      fat: totals.fatG,
      totalCarbs: totals.carbsG,
      fiber: totals.fiberKnownG,
      sugar: totals.sugarG ?? 0,
      sodium: totals.sodiumMg ?? 0,
      weight: totals.preparedWeightG,
    });
    const disclaimer = buildNutritionDisclaimer(
      totals.hasAiEstimate,
      totals.hasOff,
    );

    await queryFn(UPDATE_VERSION_NUTRITION_SQL, [
      versionId,
      totals.calories / version.servings,
      totals.proteinG / version.servings,
      totals.carbsG / version.servings,
      totals.fatG / version.servings,
      totals.fiberG === null ? null : totals.fiberG / version.servings,
      totals.sugarG === null ? null : totals.sugarG / version.servings,
      totals.sodiumMg === null ? null : totals.sodiumMg / version.servings,
      totals.preparedWeightG,
      satiety.score,
      disclaimer,
      totals.hasAiEstimate,
      totals.hasOff,
    ]);

    const updated = await fetchVersionNutrition(versionId, queryFn);
    return updated ? mapRowToNutritionInfo(updated) : null;
  } catch (error) {
    await markNutritionFailed(versionId, queryFn);
    throw error;
  }
};

export const scheduleNutritionRefresh = (
  versionId: string,
  queryFn: QueryFn = defaultQuery,
) => {
  // Skip background work in Jest unit tests (covered by refreshRecipeNutrition tests).
  if (process.env['JEST_WORKER_ID'] !== undefined) {
    return;
  }
  // Defer so the caller's follow-up queries (e.g. reload detail) finish first.
  setImmediate(() => {
    void refreshRecipeNutrition(versionId, queryFn).catch((error: unknown) => {
      serverLog('error', 'nutrition refresh failed', {
        versionId,
        error: error instanceof Error ? error.message : 'unknown',
      });
    });
  });
};
