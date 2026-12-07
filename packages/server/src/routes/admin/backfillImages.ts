import type {
  AdminDataQualityImageBackfillResponse,
  AdminDataQualityImageBackfillResult,
} from '@eciperay/types';
import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {
  autoGenerateRecipeImage,
  autoImageContextFromDetail,
} from '../../lib/autoGenerateRecipeImage.js';

import {loadAdminRecipeContext} from './shared.js';

type QueryFn = typeof defaultQuery;

// Every recipe in the data-quality queue's no-image set, oldest
// first (the #535 backfill script's order): candidates are loaded
// by id alone and each recipe's detail + owner are resolved through
// the shared admin loader, exactly as the per-entry action does.
const LIST_CANDIDATES_SQL = `
  select r.id as recipe_id
  from recipes r
  order by r.created_at asc
`;

/**
 * POST /admin/data-quality/generate-images (#903): Backfill all —
 * run the existing auto-generation flow for every recipe in the
 * no-image queue, SEQUENTIALLY (each generation spends the recipe
 * owner's AI quota; a sequential pass keeps the spend ordered and
 * the per-recipe results attributable), and report each recipe's
 * outcome in the response. A recipe whose generation fails keeps
 * its place in the queue — its outcome here is the visible record
 * of the failure, never a silent no-op (#826's root defect was
 * silent failure). Recipes that gained an image since the queue
 * was read are not part of the no-image set and are skipped over
 * (the per-entry endpoint reports `skipped-has-image` for those).
 */
export const adminGenerateAllImages = async (
  res: Response,
  queryFn: QueryFn,
) => {
  const candidates = await queryFn<{recipe_id: string}>(
    LIST_CANDIDATES_SQL,
  );
  const results: AdminDataQualityImageBackfillResult[] = [];
  for (const candidate of candidates.rows) {
    const context = await loadAdminRecipeContext(
      candidate.recipe_id,
      queryFn,
    );
    if (!context || context.detail.imageUrl) {
      continue;
    }
    const outcome = await autoGenerateRecipeImage(
      {
        userId: context.ownerId,
        supabaseUid: context.ownerSupabaseUid,
        recipe: autoImageContextFromDetail(context.detail),
      },
      queryFn,
    );
    results.push({
      recipeId: candidate.recipe_id,
      title: context.detail.title,
      outcome,
    });
  }
  const body: AdminDataQualityImageBackfillResponse = {results};
  res.json(body);
};
