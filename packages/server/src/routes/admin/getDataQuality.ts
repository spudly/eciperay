import type {AdminDataQualityItem} from '@eciperay/types';
import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {mapRowToRecipeDetail} from '../../lib/mapRowToRecipeDetail.js';
import {GET_RECIPE_DETAIL_SQL} from '../recipes/queries.js';

import {toDataQualityItem} from './shared.js';

type QueryFn = typeof defaultQuery;

const LIST_CANDIDATES_SQL = `
  select r.id as recipe_id, r.user_id as owner_id, u.email as owner_email
  from recipes r
  join users u on u.id = r.user_id
  order by r.updated_at desc
`;

/**
 * GET /admin/data-quality (#831): the backfill queue across ALL
 * users' recipes. Candidate rows are loaded with the same detail
 * query the owner routes use (parameterized by each recipe's owner),
 * warnings are computed with the SHARED client warnings module
 * (`@eciperay/client/recipeWarnings` — the same rules the web/app
 * detail views use, so the queue can never drift from what owners
 * see), and only recipes with at least one issue are returned.
 */
export const getDataQuality = async (
  res: Response,
  queryFn: QueryFn,
) => {
  const candidates = await queryFn<{
    recipe_id: string;
    owner_id: string;
    owner_email: string;
  }>(LIST_CANDIDATES_SQL);
  const items: AdminDataQualityItem[] = [];
  for (const candidate of candidates.rows) {
    const detailResult = await queryFn(GET_RECIPE_DETAIL_SQL, [
      candidate.recipe_id,
      candidate.owner_id,
    ]);
    const row = detailResult.rows[0];
    if (!row) {
      continue;
    }
    const detail = mapRowToRecipeDetail(
      row as Parameters<typeof mapRowToRecipeDetail>[0],
    );
    const item = toDataQualityItem(detail, {
      ownerId: candidate.owner_id,
      ownerEmail: candidate.owner_email,
    });
    if (item) {
      items.push(item);
    }
  }
  res.json({items});
};
