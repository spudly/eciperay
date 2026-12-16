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
 * Display line for a component reference row (#1063 tranche 2, revised
 * plan §2): the amount is reference servings scaled by the parent's
 * scale factor, expressed in the component's own servings — never as a
 * raw quantity against the snapshot name, which would read like a plain
 * ingredient amount. A row whose component is gone (FK set null on
 * delete) or was never resolvable renders from its snapshot name with
 * an unavailable marker instead of a servings amount, so the parent
 * page degrades gracefully and never implies a live link.
 */
export const formatComponentReferenceLine = (
  ingredient: Pick<Ingredient, 'quantity' | 'name' | 'componentRecipeId'>,
  scaleFactor: number,
): string => {
  if (!ingredient.componentRecipeId) {
    return `${ingredient.name} (recipe unavailable)`;
  }
  if (ingredient.quantity === null) {
    return ingredient.name;
  }
  const scaledServings = scaleQuantity(ingredient.quantity, null, scaleFactor);
  const servings = Number(scaledServings) === 1 ? 'serving' : 'servings';
  return `${scaledServings} ${servings} ${ingredient.name}`;
};
// Component-recipe expansion (#1063 tranche 1, revised plan) lives in
// componentExpansion.ts and is re-exported here so existing
// recipeScaling import paths keep working.
export {
  componentScaleFactor,
  expandRecipeIngredients,
  expansionIsPartial,
  MAX_COMPONENT_EXPANSION_DEPTH,
  type ComponentIngredientLike,
  type ComponentProvenance,
  type ComponentRecipeLike,
  type ComponentRecipeResolver,
  type ComponentUnavailableLine,
  type ExpandedComponentLine,
  type ExpandedIngredientLine,
} from './componentExpansion.js';
