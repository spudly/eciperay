import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {mapRowToPublicRecipeDiscoveryItem} from '../../lib/mapRowToRecipeDetail.js';
import type {OptionalAuthedRequest} from '../../middleware/optionalAuth.js';
import {
  buildSearchQuerySql,
  filterBindValues,
  parseRecipeListFilterParams,
  relevanceScoreSql,
} from '../recipes/listFilterParams.js';
import {buildListPublicRecipesSql} from '../recipes/sqlConstants.js';

type QueryFn = typeof defaultQuery;

export const listPublicRecipes = async (
  req: OptionalAuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const params = parseRecipeListFilterParams(req);
  if (params.sort === 'invalid') {
    res.status(400).json({error: 'Invalid sort parameter'});
    return;
  }
  if (params.sortDir === 'invalid') {
    res.status(400).json({error: 'Invalid sortDir parameter'});
    return;
  }
  const baseValues = [
    params.limit,
    params.offset,
    ...filterBindValues(params),
  ];
  const searchQuerySql = buildSearchQuerySql(
    params.searchQuery,
    baseValues.length + 1,
    'public',
  );
  const relevance =
    params.sort === 'relevance'
      ? relevanceScoreSql(
          params.searchQuery,
          baseValues.length + searchQuerySql.values.length + 1,
        )
      : {sql: '(0)', values: [] as (string | number)[]};
  // Per-user hide exclusion (#794 tranche 1): optionalAuth resolved a viewer
  // → exclude their hard-hidden recipes, binding their user id after every
  // other bind. Anonymous requests take the exact pre-tranche path: same
  // SQL, same binds, byte-identical behavior.
  const userId = req.userId;
  const hideExclusionUserParam =
    userId === undefined
      ? undefined
      : baseValues.length + searchQuerySql.values.length + relevance.values.length + 1;
  const result = await queryFn(
    buildListPublicRecipesSql(
      params.sort,
      params.sortDir,
      searchQuerySql.sql,
      relevance.sql,
      hideExclusionUserParam,
    ),
    [
      ...baseValues,
      ...searchQuerySql.values,
      ...relevance.values,
      ...(userId === undefined ? [] : [userId]),
    ],
  );
  res.json(
    result.rows.map(row =>
      mapRowToPublicRecipeDiscoveryItem(
        row as Parameters<typeof mapRowToPublicRecipeDiscoveryItem>[0],
      ),
    ),
  );
};
