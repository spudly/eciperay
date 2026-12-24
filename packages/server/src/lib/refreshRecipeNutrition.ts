import type {NutritionInfo} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {
  expandRecipeIngredients,
  loadComponentRecipeMap,
  resolverFromComponentMap,
} from './expandComponentIngredients.js';
import {
  applyAiEstimateFallback,
  hasCoreNutritionValues,
  type AiEstimateFallbackDeps,
} from './nutrition/aiFallback.js';
import {
  buildNutritionDisclaimer,
  buildPartialNutritionDisclaimer,
  sumIngredientNutrition,
  type IngredientNutritionContribution,
} from './nutrition/calculateNutrition.js';
import {
  garnishDefaultForIngredient,
  garnishDefaultKey,
} from './nutrition/garnishDefaults.js';
import {
  resolveIngredientNutrition,
  type ResolvedIngredientNutrition,
} from './nutrition/ingredientNutritionCache.js';
import {roundNutritionValues} from './nutrition/roundNutrition.js';
import {
  hasReferenceWeights,
  loadReferenceWeightsSafely,
  type ReferenceWeights,
} from './nutrition/referenceWeights.js';
import {resolveIngredientGrams} from './nutrition/unitToGrams.js';
import {
  fetchVersionIngredients,
  fetchVersionNutrition,
  linkIngredientNutrition,
  mapRowToNutritionInfo,
  markNutritionFailed,
  markNutritionPending,
  UPDATE_VERSION_NUTRITION_SQL,
  type VersionIngredientRow,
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
  /** Injectable DB reference weights (#1382); loaded from the DB on first need when omitted. */
  referenceWeights?: ReferenceWeights;
  /** Injectable AI estimators for the #1385 fallback; defaults to the real AI tiers. */
  aiFallbackDeps?: AiEstimateFallbackDeps;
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
const RECIPE_OWNER_SQL = `
  select user_id from recipes where id = $1
`;

/**
 * Expands a version's rows for the nutrition pass (#1063 tranche 2):
 * components resolve as the recipe OWNER reads them (own + public —
 * a component the owner cannot read contributes nothing, so private
 * content never leaks into a parent's nutrition either). Expanded
 * lines carry no stored nutrition link of their own here — the
 * resolver's cache is keyed by name in this pass, and linking stays
 * with the parent's own rows.
 */
const expandVersionIngredients = async (
  rows: VersionIngredientRow[],
  version: {recipe_id: string; servings: number},
  queryFn: QueryFn,
): Promise<VersionIngredientRow[]> => {
  const ownerResult = await queryFn(RECIPE_OWNER_SQL, [version.recipe_id]);
  const ownerId = (
    ownerResult.rows[0] as {user_id: string} | undefined
  )?.user_id;
  if (!ownerId) {
    return rows.filter(row => row.kind !== 'recipe');
  }
  const componentRows = rows.map(row => ({
    id: row.id ?? '',
    sortOrder: row.sort_order ?? 0,
    kind: row.kind ?? 'ingredient',
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    notes: row.notes ?? null,
    isOptional: false,
    componentRecipeId: row.component_recipe_id ?? null,
  }));
  const components = await loadComponentRecipeMap(
    componentRows,
    ownerId,
    queryFn,
  );
  return expandRecipeIngredients(
    {id: version.recipe_id, servings: version.servings, ingredients: componentRows},
    version.servings,
    resolverFromComponentMap(components),
  )
    .filter(line => line.kind === 'ingredient')
    .map(line => ({
      name: line.name,
      quantity: line.quantity,
      unit: line.unit,
      notes: line.notes ?? null,
    }));
};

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
    const rawIngredients = await fetchVersionIngredients(versionId, queryFn);
    // #1063 tranche 2: component rows contribute through the ONE
    // expansion function — the component's ingredients, scaled by the
    // one rule at the parent's base servings, replace the reference
    // row; the component's name itself is never resolved as a food.
    // Unavailable components expand to placeholder lines, which are
    // not ingredients and contribute nothing (the result is partial,
    // never an error). Recipes without references skip this entirely.
    const ingredients = rawIngredients.some(
      ingredient => ingredient.kind === 'recipe',
    )
      ? await expandVersionIngredients(rawIngredients, version, queryFn)
      : rawIngredients;

    // DB reference weights (#1382) load lazily, only when a count
    // line misses every earlier resolution tier.
    let referenceWeights = deps.referenceWeights;
    const contributions: IngredientNutritionContribution[] = [];
    // The same ingredient can appear twice in one recipe; resolve it
    // once per refresh so a stored estimate triggers at most one
    // self-upgrade re-check per calculation.
    const resolvedByName = new Map<string, ResolvedIngredientNutrition>();
    for (const ingredient of ingredients) {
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
      let resolution = resolveIngredientGrams(
        ingredient.quantity,
        ingredient.unit,
        ingredient.name,
        resolved.row.portions,
        resolved.row.portionsAreAiEstimate,
        referenceWeights,
      );
      // The store is also the source of the #1384 garnish defaults,
      // so a quantity-less garnish-class line triggers the same lazy
      // load a count line does.
      if (
        resolution.grams === null &&
        !referenceWeights &&
        ((ingredient.quantity !== null &&
          Number(ingredient.quantity) > 0) ||
          garnishDefaultKey(ingredient.name, ingredient.notes) !== null)
      ) {
        referenceWeights = await loadReferenceWeightsSafely(queryFn);
        if (hasReferenceWeights(referenceWeights)) {
          resolution = resolveIngredientGrams(
            ingredient.quantity,
            ingredient.unit,
            ingredient.name,
            resolved.row.portions,
            resolved.row.portionsAreAiEstimate,
            referenceWeights,
          );
        }
      }
      // #1384 normalization pass: a quantity-less garnish line from
      // before the import default existed still counts here, at its
      // marked standard amount, instead of being skipped as partial.
      const garnishDefault =
        resolution.grams === null
          ? garnishDefaultForIngredient(ingredient, referenceWeights)
          : null;
      let effectiveRow = resolved.row;
      let effectiveGrams = garnishDefault
        ? garnishDefault.grams
        : resolution.grams;
      let effectiveUsedAiPortion = resolution.usedAiPortion;
      // #1385 final fallback: a line every deterministic tier missed
      // (no gram resolution, or no usable core values) gets a flagged
      // AI estimate, persisted on its cache row and reused by later
      // recipes — so the recipe can reach 'ready' with every
      // ingredient counted instead of staying 'partial'. Backfill
      // for existing partial recipes is this same pass: they
      // recompute on their next save/refresh.
      if (
        !garnishDefault &&
        (effectiveGrams === null || !hasCoreNutritionValues(effectiveRow))
      ) {
        const fallback = await applyAiEstimateFallback(
          {
            row: effectiveRow,
            name: ingredient.name,
            quantity: ingredient.quantity,
            unit: ingredient.unit,
            referenceWeights,
          },
          queryFn,
          deps.aiFallbackDeps,
        );
        effectiveRow = fallback.row;
        effectiveGrams = fallback.grams;
        effectiveUsedAiPortion = fallback.usedAiPortion;
        if (fallback.row !== resolved.row) {
          resolvedByName.set(ingredient.name, {
            ...resolved,
            row: fallback.row,
          });
        }
      }
      contributions.push({
        values: effectiveRow,
        grams: effectiveGrams,
        provenance: effectiveRow.provenance,
        usedAiPortion: effectiveUsedAiPortion,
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
    // #1276: any skipped ingredient means the sum understates the
    // recipe — persist 'partial' (never 'ready') with a disclaimer
    // that says so, instead of presenting a confident wrong total.
    const isPartial = totals.skippedCount > 0;
    const disclaimer = isPartial
      ? buildPartialNutritionDisclaimer(
          totals.hasAiEstimate,
          totals.hasOff,
          totals.skippedCount,
        )
      : buildNutritionDisclaimer(totals.hasAiEstimate, totals.hasOff);

    // Store label-rounded values (#1271), not the raw float sums, so
    // every surface reading the stored row agrees.
    const perServing = roundNutritionValues({
      calories: totals.calories / version.servings,
      proteinG: totals.proteinG / version.servings,
      carbsG: totals.carbsG / version.servings,
      fatG: totals.fatG / version.servings,
      fiberG:
        totals.fiberG === null ? null : totals.fiberG / version.servings,
      sugarG:
        totals.sugarG === null ? null : totals.sugarG / version.servings,
      sodiumMg:
        totals.sodiumMg === null ? null : totals.sodiumMg / version.servings,
      preparedWeightG: totals.preparedWeightG,
    });

    await queryFn(UPDATE_VERSION_NUTRITION_SQL, [
      versionId,
      perServing.calories,
      perServing.proteinG,
      perServing.carbsG,
      perServing.fatG,
      perServing.fiberG,
      perServing.sugarG,
      perServing.sodiumMg,
      perServing.preparedWeightG,
      satiety.score,
      disclaimer,
      totals.hasAiEstimate,
      totals.hasOff,
      isPartial ? 'partial' : 'ready',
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
