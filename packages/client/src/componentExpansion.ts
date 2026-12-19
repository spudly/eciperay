import type {
  ComponentIngredientLike,
  ComponentProvenance,
  ComponentRecipeResolver,
  ComponentUnavailableLine,
  ExpandedComponentLine,
  ExpandedIngredientLine,
} from './componentExpansionTypes.js';

export type {
  ComponentIngredientLike,
  ComponentProvenance,
  ComponentRecipeLike,
  ComponentRecipeResolver,
  ComponentUnavailableLine,
  ExpandedComponentLine,
  ExpandedIngredientLine,
} from './componentExpansionTypes.js';

/**
 * Component recipes (#1063 tranche 1, revised plan): the ONE expansion
 * function every consumer (display, shopping, nutrition, cook mode —
 * tranches 2/3) uses to resolve 'recipe' rows into component ingredients.
 * componentScale = parentScale × (referenceServings ÷ componentServings),
 * applied exactly once — consumers must NOT scale the output again
 * (Mealie's double-scaling bug, their PR #7537, is the failure this
 * prevents).
 */

// Recursion cap for nested components (#1063, decided 2a): components of
// components expand recursively, but a pathological or cyclic graph must
// terminate — a branch past the cap degrades to a placeholder row.
export const MAX_COMPONENT_EXPANSION_DEPTH = 5;

/**
 * The one scaling rule as a standalone factor: how much of a component a
 * reference pulls in, relative to the component as written. A null
 * reference quantity names no amount, so it reads as the component's full
 * yield (its whole servings count) — the textual "1 recipe X" case.
 */
export const componentScaleFactor = (
  parentScaleFactor: number,
  referenceServings: number | null,
  componentServings: number,
): number => {
  // A component with no usable servings anchor cannot be portioned; the
  // anchor falls back to 1 rather than dividing by zero.
  const anchor = componentServings > 0 ? componentServings : 1;
  const servings = referenceServings ?? anchor;
  return parentScaleFactor * (servings / anchor);
};

const unavailableLine = (
  row: ComponentIngredientLike,
  reason: ComponentUnavailableLine['reason'],
): ComponentUnavailableLine => ({
  kind: 'component-unavailable',
  id: row.id,
  sortOrder: row.sortOrder,
  // The row's name is the save-time snapshot of the component's title, so
  // a deleted or renamed component still renders a sensible line.
  name: row.name.trim() ? row.name : 'component unavailable',
  quantity: null,
  unit: null,
  notes: row.notes,
  isOptional: row.isOptional,
  componentRecipeId: row.componentRecipeId ?? null,
  viaComponent: null,
  reason,
});

type ExpandState = {
  factor: number;
  resolveComponent: ComponentRecipeResolver | undefined;
  viaComponent: ComponentProvenance | null;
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
  viaComponent: state.viaComponent,
});

const expandReference = (
  row: ComponentIngredientLike,
  state: ExpandState,
): ExpandedComponentLine[] => {
  const componentId = row.componentRecipeId ?? null;
  if (!componentId) {
    return [unavailableLine(row, 'missing')];
  }
  const isCyclic = state.ancestorIds.includes(componentId);
  if (isCyclic || state.depth >= MAX_COMPONENT_EXPANSION_DEPTH) {
    return [unavailableLine(row, isCyclic ? 'cycle' : 'depth')];
  }
  const component = state.resolveComponent?.(componentId);
  if (!component) {
    return [unavailableLine(row, 'missing')];
  }
  return expandRows(component.ingredients, {
    factor: componentScaleFactor(state.factor, row.quantity, component.servings),
    resolveComponent: state.resolveComponent,
    viaComponent: {
      recipeId: componentId,
      title: component.title ?? row.name,
      referenceServings: row.quantity ?? component.servings,
    },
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

/**
 * Expands a recipe detail cooked at `targetServings` into a flat list of
 * ingredient lines: the parent's own rows scaled by the parent scale
 * factor, with every 'recipe' row replaced by the component's ingredients
 * scaled by the one rule above (recursively). A branch that cannot expand
 * (deleted/inaccessible component, cycle, depth cap) degrades to a single
 * placeholder row in place, so the result is partial rather than an error.
 */
export const expandRecipeIngredients = (
  recipeDetail: {
    id?: string;
    servings: number;
    ingredients: readonly ComponentIngredientLike[];
  },
  targetServings: number,
  resolveComponent?: ComponentRecipeResolver,
): ExpandedComponentLine[] => {
  // A recipe with no usable servings count has no scale anchor; cooking
  // it "at" any target is its own size, so the factor is 1.
  const parentScaleFactor =
    recipeDetail.servings > 0 ? targetServings / recipeDetail.servings : 1;
  return expandRows(recipeDetail.ingredients, {
    factor: parentScaleFactor,
    resolveComponent,
    viaComponent: null,
    ancestorIds: recipeDetail.id ? [recipeDetail.id] : [],
    depth: 0,
  });
};

/** True when any branch of an expansion degraded to a placeholder. */
export const expansionIsPartial = (
  lines: readonly ExpandedComponentLine[],
): boolean => lines.some(line => line.kind === 'component-unavailable');
