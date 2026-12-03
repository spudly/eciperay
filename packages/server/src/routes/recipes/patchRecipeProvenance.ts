import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';
import {getParam} from '../../lib/getParam.js';
import {mapRowToRecipeDetail} from '../../lib/mapRowToRecipeDetail.js';
import {
  RecipeProvenanceError,
  resolveExplicitProvenance,
} from '../../lib/recipeProvenance.js';
import {RecipeProvenancePatchSchema, validate} from '../../lib/schemas.js';

import {GET_RECIPE_DETAIL_SQL} from './queries.js';

type QueryFn = typeof defaultQuery;

const SET_PROVENANCE_SQL = `
  update recipes
  set provenance_source = $3, provenance_detail = $4
  where id = $1 and user_id = $2
`;

/**
 * Record a recipe's provenance after creation (#609 tranche 3): the MCP
 * migration path sets provenance on existing recipes whose creation path
 * could not infer it (or recorded it wrong). Only the provenance record
 * changes — visibility is a separate field, set through the sharing
 * endpoint. Owner-scoped: a recipe the caller does not own is a 404.
 */
export const patchRecipeProvenance = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const body = validate(RecipeProvenancePatchSchema, req, res);
  if (!body.ok) {
    return;
  }

  const recipeId = getParam(req, 'id');
  const detail = await queryFn(GET_RECIPE_DETAIL_SQL, [recipeId, req.userId]);
  const row = detail.rows[0] as
    | (Parameters<typeof mapRowToRecipeDetail>[0] & {
        source_url: string | null;
      })
    | undefined;
  if (!row) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }

  let provenance;
  try {
    provenance = resolveExplicitProvenance(
      {source: body.data.source, detail: body.data.detail ?? null},
      {sourceUrl: row.source_url ?? null},
    );
  } catch (error) {
    if (error instanceof RecipeProvenanceError) {
      res.status(400).json({error: error.message});
      return;
      /* c8 ignore start -- resolveExplicitProvenance throws only RecipeProvenanceError for schema-valid input; the rethrow below guards against unexpected resolver failures */
    }
    throw error;
  }
  /* c8 ignore stop */

  const updated = await queryFn(SET_PROVENANCE_SQL, [
    recipeId,
    req.userId,
    provenance.source,
    provenance.detail,
  ]);
  if (updated.rowCount === 0) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }

  const refreshed = await queryFn(GET_RECIPE_DETAIL_SQL, [
    recipeId,
    req.userId,
  ]);
  const refreshedRow = refreshed.rows[0];
  if (!refreshedRow) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  res.json(
    mapRowToRecipeDetail(
      refreshedRow as Parameters<typeof mapRowToRecipeDetail>[0],
    ),
  );
};
