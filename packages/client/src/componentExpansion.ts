import type {Ingredient} from '@eciperay/types';

/**
 * Component recipes (#1063 tranche 1, revised plan): the ONE expansion
 * function every consumer (display, shopping lists, nutrition, cook mode —
 * tranches 2/3) uses to resolve 'recipe' ingredient rows into the
 * component's own ingredients.
 *
 * The one quantity rule, defined here and nowhere else:
 *
 *   componentScale = parentScaleFactor × (referenceServings ÷ componentServings)
 *
 * A 'recipe' row's `quantity` IS its reference servings — how many servings
 * of the component the parent uses — and each component ingredient's
 * effective quantity is its own quantity × componentScale, applied exactly
 * once. (Mealie's double-scaling bug, their PR #7537 — expansion multiplied
 * once, then the consumer's own scale factor multiplied again — is the
 * failure this prevents: consumers must NOT scale the output again.)
 */

// Recursion cap for nested components (#1063, decided 2a): components of
// components expand recursively, but a pathological or cyclic graph must
// terminate — a branch past the cap degrades to a placeholder row.
export const MAX_COMPONENT_EXPANSION_DEPTH = 5;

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
 * Resolves a component recipe id to the component's current active
 * version, or null/undefined when it is deleted or inaccessible to the
 * reader — expansion turns that into a placeholder row, never an error,
 * so a private component never leaks through a public parent.
 */
export type ComponentRecipeResolver = (
  componentRecipeId: string,
) => ComponentRecipeLike | null | undefined;

/** Provenance of a line expanded out of a component recipe. */
export type ComponentProvenance = {
  recipeId: string;
  title: string;
  referenceServings: number;
};

type ExpandedLineBase = {
  id: string;
  sortOrder: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  isOptional: boolean;
  componentRecipeId: string | null;
  /** The component this line came from, or null for the parent's own rows. */
  viaComponent: ComponentProvenance | null;
};

export type ExpandedIngredientLine = ExpandedLineBase & {
  kind: 'ingredient' | 'heading';
};

export type ComponentUnavailableLine = ExpandedLineBase & {
  kind: 'component-unavailable';
  quantity: null;
  unit: null;
  /** Why the placeholder stands in: missing, cycle, or the depth cap. */
  reason: 'missing' | 'cycle' | 'depth';
};

export type ExpandedComponentLine =
  ExpandedIngredientLine | ComponentUnavailableLine;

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
  const referenceServings = row.quantity ?? component.servings;
  return expandRows(component.ingredients, {
    factor: componentScaleFactor(state.factor, row.quantity, component.servings),
    resolveComponent: state.resolveComponent,
    viaComponent: {
      recipeId: componentId,
      title: component.title ?? row.name,
      referenceServings,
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
