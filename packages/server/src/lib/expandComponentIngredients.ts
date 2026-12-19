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

const COMPONENT_RECIPE_SQL = `
  select r.id as recipe_id, rv.title as title, rv.servings as servings,
         i.id as ingredient_id, i.sort_order as sort_order,
         i.kind as kind, i.name as name, i.quantity as quantity,
         i.unit as unit, i.notes as notes, i.is_optional as is_optional,
         i.component_recipe_id as component_recipe_id
  from recipes r
  join recipe_versions rv on rv.id = r.active_version_id
  left join ingredients i on i.recipe_version_id = rv.id
  where r.id = $1 and (r.user_id = $2 or r.visibility = 'public')
  order by i.sort_order asc
`;

type ComponentRecipeRow = {
  recipe_id: string;
  title: string | null;
  servings: number;
  ingredient_id: string | null;
  sort_order: number | null;
  kind: string | null;
  name: string | null;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  is_optional: boolean | null;
  component_recipe_id: string | null;
};

const loadOneComponentRecipe = async (
  componentRecipeId: string,
  userId: string,
  queryFn: QueryFn,
): Promise<ComponentRecipeLike | null> => {
  const result = await queryFn(COMPONENT_RECIPE_SQL, [
    componentRecipeId,
    userId,
  ]);
  const rows = rowsOf<ComponentRecipeRow>(result);
  const first = rows[0];
  if (!first) {
    return null;
  }
  return {
    id: first.recipe_id,
    title: first.title,
    servings: first.servings,
    ingredients: rows
      .filter(row => row.ingredient_id !== null)
      .map(row => ({
        id: row.ingredient_id as string,
        sortOrder: row.sort_order ?? 0,
        kind: row.kind ?? 'ingredient',
        name: row.name ?? '',
        quantity: row.quantity,
        unit: row.unit,
        notes: row.notes,
        isOptional: row.is_optional ?? false,
        componentRecipeId: row.component_recipe_id,
      })),
  };
};

/**
 * Loads every component recipe reachable from `rootIngredientRows` that
 * `userId` may read (own + public, decided 4a), breadth-first to the
 * expansion depth cap, as the resolver map the tranche-2 consumers
 * (shopping lists, nutrition) feed to expandRecipeIngredients.
 * Unreadable or deleted components are simply absent from the map —
 * expansion renders them as placeholders, never errors.
 */
export const loadComponentRecipeMap = async (
  rootIngredientRows: readonly {componentRecipeId?: string | null}[],
  userId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<Map<string, ComponentRecipeLike>> => {
  const components = new Map<string, ComponentRecipeLike>();
  let frontier = [
    ...new Set(
      rootIngredientRows.flatMap(row =>
        row.componentRecipeId ? [row.componentRecipeId] : [],
      ),
    ),
  ];
  for (
    let depth = 0;
    depth < MAX_COMPONENT_EXPANSION_DEPTH && frontier.length > 0;
    depth += 1
  ) {
    const next: string[] = [];
    for (const componentId of frontier) {
      if (components.has(componentId)) {
        continue;
      }
      const component = await loadOneComponentRecipe(
        componentId,
        userId,
        queryFn,
      );
      if (!component) {
        continue;
      }
      components.set(componentId, component);
      for (const row of component.ingredients) {
        if (row.componentRecipeId && !components.has(row.componentRecipeId)) {
          next.push(row.componentRecipeId);
        }
      }
    }
    frontier = next;
  }
  return components;
};

const COMPONENT_PARENTS_SQL = `
  select distinct r.id as recipe_id, rv.title as title
  from ingredients i
  join recipe_versions rv on rv.id = i.recipe_version_id
  join recipes r on r.active_version_id = rv.id
  where i.component_recipe_id = $1 and i.kind = 'recipe'
    and (r.user_id = $2 or r.visibility = 'public')
  order by rv.title asc
`;

export type ComponentParent = {recipeId: string; title: string};

/**
 * "Used in" (#1063 tranche 2, plan §9): the recipes whose active
 * version references this component and that the viewer may read —
 * a private parent never leaks its existence through a component the
 * viewer can see, so unreadable parents are omitted, not placeholdered.
 */
export const loadComponentParents = async (
  componentRecipeId: string,
  userId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<ComponentParent[]> => {
  const result = await queryFn(COMPONENT_PARENTS_SQL, [
    componentRecipeId,
    userId,
  ]);
  return rowsOf<{recipe_id: string; title: string}>(result).map(row => ({
    recipeId: row.recipe_id,
    title: row.title,
  }));
};

const MARK_PARENTS_NUTRITION_PENDING_SQL = `
  update recipe_versions rv
  set nutrition_status = 'pending', nutrition_updated_at = now()
  where rv.id in (
    select i.recipe_version_id
    from ingredients i
    join recipes r on r.active_version_id = i.recipe_version_id
    where i.component_recipe_id = $1 and i.kind = 'recipe'
  )
`;

/**
 * Stale-marking (#1063 tranche 2, plan §7): a component edit changes
 * every referencing parent's nutrition, so the parents' active
 * versions go back to pending instead of silently serving values
 * computed from the old component. Only active versions are marked —
 * a superseded version's nutrition is never read again.
 */
export const markReferencingParentsNutritionPending = async (
  componentRecipeId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<void> => {
  await queryFn(MARK_PARENTS_NUTRITION_PENDING_SQL, [componentRecipeId]);
};

/**
 * Fire-and-forget form of the stale-marking for save paths, mirroring
 * scheduleNutritionRefresh: deferred so the caller's own queries (the
 * detail reload) finish first, and skipped in Jest unit tests (the
 * pure function above is covered directly there).
 */
export const scheduleReferencingParentsNutritionPending = (
  componentRecipeId: string,
  queryFn: QueryFn = defaultQuery,
): void => {
  if (process.env['JEST_WORKER_ID'] !== undefined) {
    return;
  }
  setImmediate(() => {
    void markReferencingParentsNutritionPending(
      componentRecipeId,
      queryFn,
    ).catch(() => {
      // A failed stale-marking must never fail the save that already
      // committed; the parent's next own edit re-derives its nutrition
      // from the current component anyway.
    });
  });
};
