import type {Ingredient} from '@eciperay/types';

/**
 * Component recipes (#1063 tranche 1): the ONE expansion function every
 * consumer (shopping lists, nutrition, cook mode — tranches 2/3) uses to
 * resolve 'recipe' ingredient rows into the component's own ingredients.
 * Scaling is defined here and nowhere else, exactly once: a component
 * ingredient's quantity is multiplied by the accumulated factor a single
 * time. (Mealie's double-scaling bug — expanding with one factor and then
 * applying the list's scale again — is the failure this prevents;
 * callers must NOT scale the output again.)
 */

// Recursion cap for nested components (#1063): components of components
// expand recursively, but a pathological or cyclic graph must terminate.
export const MAX_COMPONENT_EXPANSION_DEPTH = 10;

export type ComponentIngredientLike = Pick<
  Ingredient,
  'id' | 'sortOrder' | 'name' | 'quantity' | 'unit' | 'notes' | 'isOptional'
> & {
  kind?: string | null;
  componentRecipeId?: string | null;
};

export type ComponentRecipeLike = {
  id: string;
  title?: string | null;
  servings: number;
  ingredients: readonly ComponentIngredientLike[];
};

/**
 * Resolves a component recipe id to the component, or null/undefined when
 * it is deleted or inaccessible to the reader — expansion turns that into
 * a placeholder line, never an error.
 */
export type ComponentRecipeResolver = (
  componentRecipeId: string,
) => ComponentRecipeLike | null | undefined;

type ExpandedLineBase = {
  id: string;
  sortOrder: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  isOptional: boolean;
  componentRecipeId: string | null;
  /** Title of the component this line was expanded from, when nested. */
  sourceComponentTitle: string | null;
};

export type ExpandedIngredientLine = ExpandedLineBase & {
  kind: 'ingredient' | 'heading';
};

export type ComponentUnavailableLine = ExpandedLineBase & {
  kind: 'component-unavailable';
  name: 'component unavailable';
  quantity: null;
  unit: null;
  sourceComponentTitle: null;
  /** Why the placeholder stands in: missing, cycle, or the depth cap. */
  reason: 'missing' | 'cycle' | 'depth';
};

export type ExpandedComponentLine =
  ExpandedIngredientLine | ComponentUnavailableLine;

const SERVING_UNITS = new Set(['serving', 'servings']);

/**
 * The batch multiplier for a component reference, anchored on the
 * component's own servings/yield: a reference quantity with a
 * batch/recipe unit (or no unit) IS the multiplier (1 = one full
 * component batch, i.e. the component exactly as written, yielding its
 * own servings); a quantity in servings converts through the anchor —
 * quantity ÷ component servings — so naming the component's full
 * servings count is likewise one batch. A null quantity reads as 1.
 */
export const componentBatchMultiplier = (
  reference: Pick<Ingredient, 'quantity' | 'unit'>,
  componentServings: number,
): number => {
  const quantity = reference.quantity ?? 1;
  const unit = reference.unit?.trim().toLowerCase() ?? '';
  if (SERVING_UNITS.has(unit)) {
    const anchor = componentServings > 0 ? componentServings : 1;
    return quantity / anchor;
  }
  return quantity;
};

const unavailableLine = (
  row: ComponentIngredientLike,
  reason: ComponentUnavailableLine['reason'],
): ComponentUnavailableLine => ({
  kind: 'component-unavailable',
  id: row.id,
  sortOrder: row.sortOrder,
  name: 'component unavailable',
  quantity: null,
  unit: null,
  notes: row.notes,
  isOptional: row.isOptional,
  componentRecipeId: row.componentRecipeId ?? null,
  sourceComponentTitle: null,
  reason,
});

type ExpandState = {
  factor: number;
  resolveComponent: ComponentRecipeResolver | undefined;
  sourceComponentTitle: string | null;
  ancestorIds: readonly string[];
  depth: number;
};

const plainLine = (
  row: ComponentIngredientLike,
  state: ExpandState,
): ExpandedIngredientLine => ({
  kind: row.kind === 'heading' ? 'heading' : 'ingredient',
  id: row.id,
  sortOrder: row.sortOrder,
  name: row.name,
  quantity: row.quantity === null ? null : row.quantity * state.factor,
  unit: row.unit,
  notes: row.notes,
  isOptional: row.isOptional,
  componentRecipeId: null,
  sourceComponentTitle: state.sourceComponentTitle,
});

const expandReference = (
  row: ComponentIngredientLike,
  state: ExpandState,
): ExpandedComponentLine[] => {
  const componentId = row.componentRecipeId ?? null;
  if (!componentId) {
    return [unavailableLine(row, 'missing')];
  }
  if (state.ancestorIds.includes(componentId)) {
    return [unavailableLine(row, 'cycle')];
  }
  if (state.depth >= MAX_COMPONENT_EXPANSION_DEPTH) {
    return [unavailableLine(row, 'depth')];
  }
  const component = state.resolveComponent?.(componentId);
  if (!component) {
    return [unavailableLine(row, 'missing')];
  }
  return expandRows(component.ingredients, {
    factor: state.factor * componentBatchMultiplier(row, component.servings),
    resolveComponent: state.resolveComponent,
    sourceComponentTitle: component.title ?? row.name,
    ancestorIds: [...state.ancestorIds, componentId],
    depth: state.depth + 1,
  });
};

const expandRows = (
  rows: readonly ComponentIngredientLike[],
  state: ExpandState,
): ExpandedComponentLine[] => {
  const lines: ExpandedComponentLine[] = [];
  const sorted = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const row of sorted) {
    if ((row.kind ?? 'ingredient') === 'recipe') {
      lines.push(...expandReference(row, state));
    } else {
      lines.push(plainLine(row, state));
    }
  }
  return lines;
};

export const expandComponentReferences = (
  recipe: {
    id?: string;
    servings?: number;
    ingredients: readonly ComponentIngredientLike[];
  },
  scaleFactor: number,
  resolveComponent?: ComponentRecipeResolver,
): ExpandedComponentLine[] =>
  expandRows(recipe.ingredients, {
    factor: scaleFactor,
    resolveComponent,
    sourceComponentTitle: null,
    ancestorIds: recipe.id ? [recipe.id] : [],
    depth: 0,
  });
