import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';

import {LIST_INGREDIENT_NAMES_SQL} from './sqlConstants.js';

type QueryFn = typeof defaultQuery;

/**
 * GET /recipes/ingredient-names (#794 tranche 3): the distinct
 * ingredient names across the requester's own + shared + saved
 * recipes, alphabetical — the data source for the By-ingredient
 * browse mode's picker. Selecting a name applies the existing
 * `ingredient` list filter; this endpoint adds no new filtering.
 */
export const listIngredientNames = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const result = await queryFn(LIST_INGREDIENT_NAMES_SQL, [req.userId]);
  res.json(result.rows.map(row => (row as {name: string}).name));
};
