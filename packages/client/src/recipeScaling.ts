import type {Ingredient, Instruction} from '@eciperay/types';

import {scaleQuantity} from './scaleQuantity.js';

export const RECIPE_SCALE_MULTIPLIERS = [0.5, 1, 2, 3] as const;

export type RecipeScaleMultiplier = (typeof RECIPE_SCALE_MULTIPLIERS)[number];

export const servingsForMultiplier = (
  baseServings: number,
  multiplier: RecipeScaleMultiplier,
): number => Math.max(1, Math.round(baseServings * multiplier));

export const scaleFactorFromServings = (
  baseServings: number,
  servings: number,
): number => servings / baseServings;

export const resolveRecipeServings = (
  override: string | number | null | undefined,
  baseServings: number,
): number => {
  const parsed =
    typeof override === 'string'
      ? Number(override)
      : typeof override === 'number'
        ? override
        : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 1) {
    return baseServings;
  }
  return Math.round(parsed);
};

export const formatScaleMultiplierLabel = (
  multiplier: RecipeScaleMultiplier,
): string => (multiplier === 0.5 ? '½×' : `${multiplier}×`);

export const isActiveScaleMultiplier = (
  baseServings: number,
  servings: number,
  multiplier: RecipeScaleMultiplier,
): boolean => {
  if (servings !== servingsForMultiplier(baseServings, multiplier)) {
    return false;
  }
  if (servings === baseServings && multiplier !== 1) {
    return false;
  }
  return true;
};

export const sortIngredientsByOrder = <T extends {sortOrder: number}>(
  ingredients: T[],
): T[] => [...ingredients].sort((a, b) => a.sortOrder - b.sortOrder);

/**
 * Auto-sort by first use in the instructions (#643 amendment): order by
 * the referencing step (ties keep canonical `sortOrder`), so the list
 * reads in cooking order. Unreferenced ingredients keep relative
 * `sortOrder` after referenced ones; no links at all keeps plain
 * `sortOrder`. Presentation only: the flat list stays canonical for
 * scaling, shopping, and nutrition.
 */
const buildFirstUseStepMap = (
  ingredients: readonly {id: string}[],
  instructions: (Pick<Instruction, 'stepNumber' | 'ingredientReferences'> &
    Partial<Pick<Instruction, 'kind'>>)[],
): Map<string, number> => {
  const knownIds = new Set(ingredients.map(ingredient => ingredient.id));
  const firstUseStep = new Map<string, number>();
  const steps = [...instructions].sort((a, b) => a.stepNumber - b.stepNumber);
  for (const [stepIndex, step] of steps.entries()) {
    if (step.kind === 'heading') {
      continue;
    }
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- payloads from before #643 (and the web e2e fixtures) omit ingredientReferences, whatever the current type says; the detail render must tolerate the absent field instead of crashing
    for (const id of step.ingredientReferences ?? []) {
      if (knownIds.has(id) && !firstUseStep.has(id)) {
        firstUseStep.set(id, stepIndex);
      }
    }
  }
  return firstUseStep;
};

export const sortIngredientsByInstructionUse = <
  T extends {id: string; sortOrder: number; kind?: string},
>(
  ingredients: T[],
  instructions: (Pick<Instruction, 'stepNumber' | 'ingredientReferences'> &
    Partial<Pick<Instruction, 'kind'>>)[],
): T[] => {
  const baseline = sortIngredientsByOrder(ingredients);
  // Grouped lists (#896): heading rows pin their groups in place, so a
  // use-order sort would tear groups apart — the canonical order IS the
  // grouped order and wins whenever any heading row is present.
  if (baseline.some(ingredient => ingredient.kind === 'heading')) {
    return baseline;
  }
  const firstUseStep = buildFirstUseStepMap(baseline, instructions);
  if (firstUseStep.size === 0) {
    return baseline;
  }
  return baseline
    .map((ingredient, index) => ({ingredient, index}))
    .sort((a, b) => {
      const stepA =
        firstUseStep.get(a.ingredient.id) ?? Number.POSITIVE_INFINITY;
      const stepB =
        firstUseStep.get(b.ingredient.id) ?? Number.POSITIVE_INFINITY;
      return stepA - stepB || a.index - b.index;
    })
    .map(entry => entry.ingredient);
};

export const formatScaledIngredientLine = (
  ingredient: Pick<Ingredient, 'quantity' | 'unit' | 'name'>,
  scaleFactor: number,
): string => {
  const scaled = scaleQuantity(
    ingredient.quantity,
    ingredient.unit,
    scaleFactor,
  );
  return scaled ? `${scaled} ${ingredient.name}` : ingredient.name;
};

/**
 * Component recipes (#1063 tranche 1): the ONE expansion function every
 * consumer (shopping lists, nutrition, cook mode — tranches 2/3) uses to
 * resolve 'recipe' ingredient rows into the component's own ingredients.
 * Scaling is defined here and nowhere else, exactly once: a component
 * ingredient's quantity is multiplied by the accumulated factor a single time.
 * (Mealie's double-scaling bug — expanding with one factor and then applying
 * the list's scale again — is the failure this prevents; callers must NOT scale
 * the output again.)
 *
 * The accumulated factor for a component's ingredients is: parent scaleFactor ×
 * the reference row's batch multiplier. The batch multiplier is anchored on the
 * component's own servings/yield: a reference quantity with a batch/recipe unit
 * (or no unit) IS the multiplier (1 = one full component batch, i.e. the
 * component recipe exactly as written, yielding its own servings); a reference
 * quantity expressed in servings converts through the anchor — quantity ÷
 * component servings — so naming the component's full servings count is
 * likewise one batch. A null quantity reads as 1.
 */

// Recursion cap for nested components (#1063): components of components
// expand recursively, but a pathological or cyclic graph must terminate.
export const MAX_COMPONENT_EXPANSION_DEPTH = 10;

export type ComponentIngredientLike = Pick<
  Ingredient,
  'id' | 'sortOrder' | 'name' | 'quantity' | 'unit' | 'notes' | 'isOptional'
> & {
  kind?: Ingredient['kind'] | string | null;
  componentRecipeId?: string | null;
};

export type ComponentRecipeLike = {
  id: string;
  title?: string | null;
  servings: number;
  ingredients: readonly ComponentIngredientLike[];
};

/**
 * Resolves a component recipe id to the component, or null/undefined when it is
 * deleted or inaccessible to the reader — expansion turns that into a
 * placeholder line, never an error.
 */
export type ComponentRecipeResolver = (
  componentRecipeId: string,
) => ComponentRecipeLike | null | undefined;

export type ExpandedIngredientLine = {
  kind: 'ingredient' | 'heading';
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

export type ComponentUnavailableLine = {
  kind: 'component-unavailable';
  id: string;
  sortOrder: number;
  name: 'component unavailable';
  quantity: null;
  unit: null;
  notes: string | null;
  isOptional: boolean;
  componentRecipeId: string | null;
  sourceComponentTitle: null;
  /**
   * Why the placeholder stands in: missing component, a cycle in the stored
   * graph, or the expansion depth cap.
   */
  reason: 'missing' | 'cycle' | 'depth';
};

export type ExpandedComponentLine =
  ExpandedIngredientLine | ComponentUnavailableLine;

const SERVING_UNITS = new Set(['serving', 'servings']);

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

const expandRows = (
  rows: readonly ComponentIngredientLike[],
  factor: number,
  resolveComponent: ComponentRecipeResolver | undefined,
  sourceComponentTitle: string | null,
  ancestorIds: readonly string[],
  depth: number,
): ExpandedComponentLine[] => {
  const lines: ExpandedComponentLine[] = [];
  for (const row of sortIngredientsByOrder([...rows])) {
    if ((row.kind ?? 'ingredient') !== 'recipe') {
      lines.push({
        kind: row.kind === 'heading' ? 'heading' : 'ingredient',
        id: row.id,
        sortOrder: row.sortOrder,
        name: row.name,
        quantity: row.quantity === null ? null : row.quantity * factor,
        unit: row.unit,
        notes: row.notes,
        isOptional: row.isOptional,
        componentRecipeId: null,
        sourceComponentTitle,
      });
      continue;
    }
    const componentId = row.componentRecipeId ?? null;
    if (!componentId) {
      lines.push(unavailableLine(row, 'missing'));
      continue;
    }
    if (ancestorIds.includes(componentId)) {
      lines.push(unavailableLine(row, 'cycle'));
      continue;
    }
    if (depth >= MAX_COMPONENT_EXPANSION_DEPTH) {
      lines.push(unavailableLine(row, 'depth'));
      continue;
    }
    const component = resolveComponent?.(componentId);
    if (!component) {
      lines.push(unavailableLine(row, 'missing'));
      continue;
    }
    const componentFactor =
      factor * componentBatchMultiplier(row, component.servings);
    lines.push(
      ...expandRows(
        component.ingredients,
        componentFactor,
        resolveComponent,
        component.title ?? row.name,
        [...ancestorIds, componentId],
        depth + 1,
      ),
    );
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
  expandRows(
    recipe.ingredients,
    scaleFactor,
    resolveComponent,
    null,
    recipe.id ? [recipe.id] : [],
    0,
  );
