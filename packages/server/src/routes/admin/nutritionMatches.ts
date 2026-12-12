import type {AdminDataQualityNutritionMatch} from '@eciperay/types';
import type {Response} from 'express';
import {z} from 'zod';

import {query as defaultQuery} from '../../db/query.js';
import {getParam} from '../../lib/getParam.js';
import {
  confirmNutritionCandidate,
  listNutritionCandidates,
  rejectNutritionCandidates,
} from '../../lib/nutrition/nutritionCandidates.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';

type QueryFn = typeof defaultQuery;

/**
 * The DQ matching-confirmation queue (#1051): ingredients whose
 * stored nutrition is an unconfirmed AI estimate WITH pending
 * below-threshold source candidates (migration 041). The estimate
 * rows live in the shared per-ingredient cache, so the queue is
 * keyed by ingredient, not by recipe — one confirmation upgrades the
 * values for every recipe and meal using the ingredient. Usage is
 * counted across both consumers (recipe ingredients and direct meal
 * ingredients) so the admin can see the blast radius of a decision.
 */
const LIST_NUTRITION_MATCHES_SQL = `
  select n.id as nutrition_id, n.display_name as ingredient_name,
         (
           (select count(*) from ingredients i where i.nutrition_id = n.id)
           + (select count(*) from meal_ingredients mi
              where mi.nutrition_id = n.id)
         ) as usage_count
  from ingredient_nutrition n
  where n.provenance = 'ai-estimate'
    and n.match_status = 'unconfirmed'
    and exists (
      select 1 from ingredient_nutrition_candidates c
      where c.nutrition_id = n.id
    )
  order by n.display_name asc
`;

type NutritionMatchRow = {
  nutrition_id: string;
  ingredient_name: string;
  // pg returns count(*) (bigint) as a string.
  usage_count: number | string;
};

export const listNutritionMatches = async (
  queryFn: QueryFn,
): Promise<AdminDataQualityNutritionMatch[]> => {
  const result = await queryFn<NutritionMatchRow>(LIST_NUTRITION_MATCHES_SQL);
  const matches: AdminDataQualityNutritionMatch[] = [];
  for (const row of result.rows) {
    const candidates = await listNutritionCandidates(row.nutrition_id, queryFn);
    if (candidates.length === 0) {
      continue;
    }
    matches.push({
      nutritionId: row.nutrition_id,
      ingredientName: row.ingredient_name,
      usageCount: Number(row.usage_count) || 0,
      candidates: candidates.map(candidate => ({
        candidateId: candidate.id,
        provenance: candidate.provenance,
        sourceRef: candidate.sourceRef,
        sourceDataset: candidate.sourceDataset,
        sourceBrand: candidate.sourceBrand,
        matchedName: candidate.matchedName,
        score: candidate.score,
        caloriesKcal: candidate.values.caloriesKcal,
        proteinG: candidate.values.proteinG,
        carbsG: candidate.values.carbsG,
        fiberG: candidate.values.fiberG,
        fatG: candidate.values.fatG,
        sodiumMg: candidate.values.sodiumMg,
      })),
    });
  }
  return matches;
};

/**
 * POST /admin/data-quality/nutrition-matches/:nutritionId/confirm
 * (#1051): the admin confirms one proposed source entry — the stored
 * estimate upgrades in place to that entry's real-source values and
 * provenance, so every recipe/meal using the ingredient heals on its
 * next nutrition refresh.
 */
export const adminConfirmNutritionMatch = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const nutritionId = getParam(req, 'nutritionId');
  const candidateId = (req.body as {candidateId?: unknown} | undefined)
    ?.candidateId;
  if (
    !z.uuid().safeParse(nutritionId).success ||
    typeof candidateId !== 'string' ||
    !z.uuid().safeParse(candidateId).success
  ) {
    res.status(400).json({error: 'A candidateId is required'});
    return;
  }
  const result = await confirmNutritionCandidate(
    nutritionId,
    candidateId,
    queryFn,
  );
  if (result.outcome === 'not-found') {
    res.status(404).json({error: 'Nutrition match not found'});
    return;
  }
  res.json({recipeId: nutritionId, outcome: 'nutrition-match-confirmed'});
};

/**
 * POST /admin/data-quality/nutrition-matches/:nutritionId/reject
 * (#1051): the admin rejects every proposed entry — the AI estimate
 * stands (and stays flagged as estimated wherever it renders), and
 * the settled row is not re-proposed on later re-checks.
 */
export const adminRejectNutritionMatch = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const nutritionId = getParam(req, 'nutritionId');
  if (!z.uuid().safeParse(nutritionId).success) {
    res.status(404).json({error: 'Nutrition match not found'});
    return;
  }
  const result = await rejectNutritionCandidates(nutritionId, queryFn);
  if (result.outcome === 'not-found') {
    res.status(404).json({error: 'Nutrition match not found'});
    return;
  }
  res.json({recipeId: nutritionId, outcome: 'nutrition-match-rejected'});
};
