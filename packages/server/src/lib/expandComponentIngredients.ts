import {
  expandRecipeIngredients,
  MAX_COMPONENT_EXPANSION_DEPTH,
  type ComponentRecipeLike,
  type ComponentRecipeResolver,
} from '@eciperay/client/recipeScaling';
import type {IngredientInput} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

type QueryFn = typeof defaultQuery;

/**
 * Server twin of the client expansion (#1063 tranche 1, revised plan):
 * the scaling math lives ONLY in @eciperay/client's componentExpansion —
 * this module re-exports `expandRecipeIngredients` for server consumers
 * and adds the server-only pieces around it (graph loading, save-time
 * validation and normalization), so no second scaling implementation can
 * drift. The identical shared test vectors run in both packages' suites
 * (componentExpansion.test.ts and expandComponentIngredients.test.ts).
 */
export {expandRecipeIngredients};
export type {ComponentRecipeLike, ComponentRecipeResolver};

type ComponentReferenceRow = Pick<IngredientInput, 'kind' | 'componentRecipeId'>;

const componentRecipeIdsOf = (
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
 * Loads the component recipe ids a recipe's ACTIVE version references, in
 * one query per recipe. A recipe that does not exist (deleted) yields no
 * rows — callers treat that as "no outgoing references" for cycle walking
 * and as a placeholder at expansion time, never as an error.
 */
const COMPONENT_REFERENCES_SQL = `
  select i.component_recipe_id as component_recipe_id
  from ingredients i
  join recipes r on r.active_version_id = i.recipe_version_id
  where r.id = $1 and i.kind = 'recipe' and i.component_recipe_id is not null
`;

const rowsOf = <T>(result: unknown): T[] => {
  const raw = Array.isArray(result)
    ? result
    : (result as {rows?: unknown}).rows;
  return (Array.isArray(raw) ? raw : []) as T[];
};

const loadComponentReferenceIds = async (
  recipeId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<string[] | null> => {
  const result = await queryFn(COMPONENT_REFERENCES_SQL, [recipeId]);
  return rowsOf<{component_recipe_id: string}>(result).map(
    row => row.component_recipe_id,
  );
};

export type ComponentGraphLoader = (
  recipeId: string,
) => Promise<readonly string[] | null>;

/**
 * Pure cycle check over a reference graph: returns the cycle path
 * (starting and ending at the parent) when saving `parentRecipeId` with
 * `proposedReferences` would make the parent reachable from one of its
 * components, and null otherwise. The walk is transitive and depth-capped
 * at MAX_COMPONENT_EXPANSION_DEPTH, matching expansion. A component the
 * loader cannot resolve (deleted/inaccessible) has no outgoing references
 * and cannot close a cycle.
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

export class ComponentReferenceInaccessibleError extends Error {
  constructor(componentRecipeId: string) {
    super(
      `component recipe ${componentRecipeId} is not readable by the recipe owner`,
    );
    this.name = 'ComponentReferenceInaccessibleError';
  }
}

type ComponentAccess = {
  ownerUserId: string;
  visibility: string;
  title: string | null;
};

const COMPONENT_ACCESS_SQL = `
  select r.user_id as owner_user_id, r.visibility as visibility,
         rv.title as title
  from recipes r
  left join recipe_versions rv on rv.id = r.active_version_id
  where r.id = $1
`;

const loadComponentAccess = async (
  componentRecipeId: string,
  queryFn: QueryFn,
): Promise<ComponentAccess | null> => {
  const result = await queryFn(COMPONENT_ACCESS_SQL, [componentRecipeId]);
  const row = rowsOf<{
    owner_user_id: string;
    visibility: string;
    title: string | null;
  }>(result)[0];
  return row
    ? {ownerUserId: row.owner_user_id, visibility: row.visibility, title: row.title}
    : null;
};

/**
 * Save-time safety + normalization for component references (#1063
 * tranche 1, revised plan §1), run by the recipe save paths before
 * ingredient rows are written. Returns the rows to store:
 *
 * - A 'recipe' row without a componentRecipeId is rejected (a null
 *   reference at READ time means the component was deleted and renders
 *   as a placeholder; at SAVE time the author must name one);
 * - Each referenced component must be readable by the recipe's owner —
 *   the owner's own recipes plus public recipes (decided 4a) — anything
 *   else is rejected, so private content can never leak through a parent;
 * - A reference that would create a cycle — direct self-reference or
 *   transitive, walked depth-capped over active versions — is rejected
 *   with an error naming the cycle;
 * - Surviving 'recipe' rows are normalized to the model: `unit` null
 *   (quantity is reference servings) and `name` refreshed to the
 *   component's current title, the snapshot a deleted/renamed component
 *   later renders from.
 */
export const prepareComponentReferenceRows = async (
  parentRecipeId: string,
  ingredients: readonly IngredientInput[],
  ownerUserId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<IngredientInput[]> => {
  const references = componentRecipeIdsOf(ingredients);
  if (
    ingredients.some(
      ing => (ing.kind ?? 'ingredient') === 'recipe' && !ing.componentRecipeId,
    )
  ) {
    throw new ComponentReferenceMissingError();
  }
  if (references.length === 0) {
    return [...ingredients];
  }
  const titlesById = new Map<string, string | null>();
  for (const reference of references) {
    const access = await loadComponentAccess(reference, queryFn);
    const isReadable =
      access !== null &&
      (access.ownerUserId === ownerUserId || access.visibility === 'public');
    if (!access || !isReadable) {
      throw new ComponentReferenceInaccessibleError(reference);
    }
    titlesById.set(reference, access.title);
  }
  const cycle = await findComponentCycle(parentRecipeId, references, recipeId =>
    loadComponentReferenceIds(recipeId, queryFn),
  );
  if (cycle) {
    throw new ComponentReferenceCycleError(cycle);
  }
  return ingredients.map(ing => {
    if ((ing.kind ?? 'ingredient') !== 'recipe' || !ing.componentRecipeId) {
      return ing;
    }
    const title = titlesById.get(ing.componentRecipeId);
    return {...ing, name: title?.trim() ? title : ing.name, unit: null};
  });
};

/**
 * Builds a resolver for expandRecipeIngredients from pre-loaded component
 * recipes (e.g. a batch load in a shopping-list or nutrition pass): ids
 * absent from the map resolve to null, which expansion renders as the
 * graceful placeholder — deleted and inaccessible components behave
 * identically by design (no private content leaks through a parent, and
 * no read ever errors on a missing component).
 */
export const resolverFromComponentMap =
  (
    components: ReadonlyMap<string, ComponentRecipeLike>,
  ): ComponentRecipeResolver =>
  id =>
    components.get(id) ?? null;
