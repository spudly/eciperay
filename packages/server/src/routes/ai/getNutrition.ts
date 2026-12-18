import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {
  consumeAiCall,
  quotaExhaustedBody,
  refundAiCall,
} from '../../lib/aiMetering.js';
import type {EntitledRequest} from '../../middleware/loadEntitlement.js';
import {getParam} from '../../lib/getParam.js';
import {
  fetchVersionNutrition,
  mapRowToNutritionInfo,
} from '../../lib/nutritionQueries.js';
import {fetchPerIngredientNutrition} from '../../lib/perIngredientNutrition.js';
import {fetchRecipeDetail} from '../../lib/recipeQueries.js';
import {refreshRecipeNutrition} from '../../lib/refreshRecipeNutrition.js';

type QueryFn = typeof defaultQuery;

const parseForceRefresh = (value: unknown): boolean =>
  value === '1' || value === 'true';

export const getNutrition = async (
  req: EntitledRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const recipe = await fetchRecipeDetail(
    getParam(req, 'id'),
    req.userId,
    queryFn,
  );
  if (!recipe) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }

  // #1275: per-ingredient contributions ride along with the totals so
  // the recipe detail can show each counted ingredient's calories and
  // net carbs (not-counted rows render no suffix). A failure here
  // must not take the totals down with it — the panel still renders.
  const withPerIngredient = async (
    info: NonNullable<ReturnType<typeof mapRowToNutritionInfo>>,
  ) => {
    try {
      const perIngredient = await fetchPerIngredientNutrition(
        recipe.versionId,
        info.servings,
        queryFn,
      );
      return {...info, perIngredient};
    } catch {
      return info;
    }
  };

  const forceRefresh = parseForceRefresh(req.query['refresh']);
  if (!forceRefresh) {
    const stored = await fetchVersionNutrition(recipe.versionId, queryFn);
    const info = stored ? mapRowToNutritionInfo(stored) : null;
    if (info) {
      // Cached nutrition is free — no quota consumed.
      res.json(await withPerIngredient(info));
      return;
    }
  }

  const quota = await consumeAiCall(req.userId, req.entitlement.plan, queryFn, {
    unlimited: req.entitlement.unlimited,
  });
  if (!quota.ok) {
    res
      .status(402)
      .json(quotaExhaustedBody('ai_quota_exhausted', quota.used, quota.limit));
    return;
  }

  try {
    const refreshed = await refreshRecipeNutrition(recipe.versionId, queryFn);
    if (!refreshed) {
      // No provider work happened (version gone) — refund the reservation.
      await refundAiCall(req.userId, queryFn, quota.periodStart);
      res.status(404).json({error: 'Recipe not found'});
      return;
    }
    res.json(await withPerIngredient(refreshed));
  } catch {
    await refundAiCall(req.userId, queryFn, quota.periodStart);
    res.status(502).json({error: 'Failed to estimate nutrition'});
  }
};
