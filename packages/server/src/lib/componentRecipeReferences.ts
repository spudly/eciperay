import {
  expandComponentReferences,
  MAX_COMPONENT_EXPANSION_DEPTH,
  type ComponentRecipeLike,
  type ComponentRecipeResolver,
} from '@eciperay/client/recipeScaling';
import type {IngredientInput} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

type QueryFn = typeof defaultQuery;

/**
 * Server mirror of the client expansion (#1063 tranche 1): the scaling math
 * lives ONLY in @eciperay/client's expandComponentReferences — this module
 * re-exports it for server consumers and adds the server-only pieces around it
 * (graph loading and save-time cycle rejection), so no second scaling
 * implementation can drift.
 */
export {expandComponentReferences, MAX_COMPONENT_EXPANSION_DEPTH};
export type {ComponentRecipeLike, ComponentRecipeResolver};

export type ComponentReferenceRow = Pick<
  IngredientInput,
  'kind' | 'componentRecipeId'
>;

export const componentRecipeIdsOf = (
  ingredients: readonly ComponentReferenceRow[],
): string[] => [
  ...new Set(
    ingredients.flatMap(ing =>
      (ing.kind ?? 'ingredient') === 'recipe' && ing.componentRecipeId
        ? [ing.componentRecipeId]
        : [],
    ),
  ),
];

/**
 * Loads the component recipe ids a recipe's ACTIVE version references, in one
 * query per recipe. A recipe that does not exist (deleted) or is not readable
 * through this query yields null — callers treat that as "no outgoing
 * references" for cycle walking and as a placeholder at expansion time, never
 * as an error.
 */
const COMPONENT_REFERENCES_SQL = `
  select i.component_recipe_id as component_recipe_id
  from ingredients i
  join recipes r on r.active_version_id = i.recipe_version_id
  where r.id = $1 and i.kind = 'recipe' and i.component_recipe_id is not null
`;

export const loadComponentReferenceIds = async (
  recipeId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<string[] | null> => {
  const result = await queryFn(COMPONENT_REFERENCES_SQL, [recipeId]);
  const rows = (Array.isArray(result) ? result : result.rows) as {
    component_recipe_id: string;
  }[];
  return rows.map(row => row.component_recipe_id);
};

export type ComponentGraphLoader = (
  recipeId: string,
) => Promise<readonly string[] | null>;

/**
 * Pure cycle check over a reference graph: returns the cycle path (starting and
 * ending at the parent) when saving `parentRecipeId` with `proposedReferences`
 * would make the parent reachable from one of its components, and null
 * otherwise. The walk is transitive and depth-capped at
 * MAX_COMPONENT_EXPANSION_DEPTH, matching expansion. A component the loader
 * cannot resolve (deleted/inaccessible) has no outgoing references and cannot
 * close a cycle.
 */
export const findComponentCycle = async (
  parentRecipeId: string,
  proposedReferences: readonly string[],
  loadReferences: ComponentGraphLoader,
  maxDepth: number = MAX_COMPONENT_EXPANSION_DEPTH,
): Promise<string[] | null> => {
  const visit = async (
    recipeId: string,
    path: string[],
    depth: number,
  ): Promise<string[] | null> => {
    if (recipeId === parentRecipeId) {
      return [...path, recipeId];
    }
    if (depth >= maxDepth || path.includes(recipeId)) {
      return null;
    }
    const outgoing = (await loadReferences(recipeId)) ?? [];
    for (const next of outgoing) {
      const cycle = await visit(next, [...path, recipeId], depth + 1);
      if (cycle) {
        return cycle;
      }
    }
    return null;
  };
  for (const reference of proposedReferences) {
    const cycle = await visit(reference, [parentRecipeId], 0);
    if (cycle) {
      return cycle;
    }
  }
  return null;
};

export class ComponentReferenceCycleError extends Error {
  constructor(cycle: string[]) {
    super(
      `component recipe reference would create a cycle: ${cycle.join(' -> ')}`,
    );
    this.name = 'ComponentReferenceCycleError';
  }
}

export class ComponentReferenceMissingError extends Error {
  constructor() {
    super('recipe ingredient rows must name a component recipe');
    this.name = 'ComponentReferenceMissingError';
  }
}

/**
 * Save-time safety for component references (#1063 tranche 1), run by the
 * recipe save paths before ingredient rows are written:
 *
 * - A 'recipe' row without a componentRecipeId is a contract violation (a null
 *   reference at READ time means the component was deleted and renders as a
 *   placeholder; at SAVE time the author must name one);
 * - A reference that would create a cycle — direct self-reference or transitive,
 *   walked depth-capped over active versions — is rejected. References to
 *   deleted/inaccessible components do NOT fail the save: they simply have no
 *   outgoing references to walk (and the placeholder rule governs them if they
 *   are ever read back).
 */
export const assertComponentReferencesValid = async (
  parentRecipeId: string,
  ingredients: readonly ComponentReferenceRow[],
  queryFn: QueryFn = defaultQuery,
): Promise<void> => {
  const references = componentRecipeIdsOf(ingredients);
  if (
    ingredients.some(
      ing => (ing.kind ?? 'ingredient') === 'recipe' && !ing.componentRecipeId,
    )
  ) {
    throw new ComponentReferenceMissingError();
  }
  if (references.length === 0) {
    return;
  }
  const cycle = await findComponentCycle(parentRecipeId, references, recipeId =>
    loadComponentReferenceIds(recipeId, queryFn),
  );
  if (cycle) {
    throw new ComponentReferenceCycleError(cycle);
  }
};

/**
 * Builds a resolver for expandComponentReferences from pre-loaded component
 * recipes (e.g. a batch load in a shopping-list or nutrition pass): ids absent
 * from the map resolve to null, which expansion renders as the graceful
 * placeholder — deleted and inaccessible components behave identically by
 * design (no private content leaks through a parent, and no read ever errors on
 * a missing component).
 */
export const resolverFromComponentMap =
  (
    components: ReadonlyMap<string, ComponentRecipeLike>,
  ): ComponentRecipeResolver =>
  id =>
    components.get(id) ?? null;
