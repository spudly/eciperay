import {query as defaultQuery} from '../db/query.js';

import {garnishDefaultKey} from './nutrition/garnishDefaults.js';
import {
  loadReferenceWeightsSafely,
  type ReferenceWeights,
} from './nutrition/referenceWeights.js';

type QueryFn = typeof defaultQuery;

type IngredientLike = {
  name: string;
  quantity: number | null;
  notes?: string | null;
};

/**
 * Loads the DB reference-weight store for an import/normalization
 * pass (#1384): the routes load it — `prepareImportedRecipeInput`
 * deliberately adds no query of its own, so request flows sequence
 * their queries — and pass the result through its options into
 * `recipeImportToInput`, which assigns garnish defaults from it.
 *
 * The load is lazy, mirroring the nutrition refresh: the store is
 * only needed when a quantity-less garnish-class line is present,
 * so imports without one pay no extra query (and route flows whose
 * query sequencing is pinned by tests are undisturbed). A failed
 * load yields the empty store via the safe loader: the line then
 * stays quantity-less at import and the post-save nutrition
 * refresh — which loads the store itself — still counts it.
 */
export const loadReferenceWeightsForImport = async (
  ingredients: IngredientLike[],
  queryFn: QueryFn,
): Promise<ReferenceWeights | undefined> => {
  const needsStore = ingredients.some(
    ingredient =>
      ingredient.quantity === null &&
      garnishDefaultKey(ingredient.name, ingredient.notes) !== null,
  );
  if (!needsStore) {
    return undefined;
  }
  return loadReferenceWeightsSafely(queryFn);
};
