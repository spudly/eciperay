import type {Ingredient, Instruction} from '@eciperay/types';

import {
  formatScaledIngredientLine,
  sortIngredientsByOrder,
} from './recipeScaling.js';

/**
 * Per-step ingredients for cook mode (#643 tranche 3, DS #919).
 *
 * The DS CookingModePage step contract: a step's own `ingredients` panel, when
 * the field is present, wins over the page-level panel for that step — an
 * explicit null hides the panel for that step, and a step without the field
 * falls back to the page-level panel. This builder encodes the host side of
 * that contract, shared by the web and app cooking screens:
 *
 * - A recipe with NO stored links at all (every instruction's
 *   `ingredientReferences` empty, the legacy library) returns steps WITHOUT the
 *   field, so the page-level full-list panel renders on every step exactly as
 *   before this tranche.
 * - Once a recipe has any links, every step carries the field: a step shows only
 *   its referenced ingredients (scaled, in ingredient sort order; a divided
 *   ingredient shows its full scaled line in each referencing step), and a step
 *   referencing nothing carries an explicit null (preheat, boil water — a
 *   legitimate panel-less step).
 * - A partially linked recipe's unreferenced ingredients gather in a mise en
 *   place group on the FIRST step (Stephen's 2026-11-21 decision): the first
 *   step's panel is the union of its own references and every unreferenced
 *   ingredient, headed with the mise en place heading whenever unreferenced
 *   ingredients exist.
 *
 * References naming no ingredient of the version are ignored — the server
 * rejects dangling references on write, so one can only arrive via stale data,
 * and it must not conjure a panel.
 */
export type CookingModeStepIngredients = {heading: string; lines: string[]};

export type CookingModeStep = {
  stepNumber: number;
  body: string;
  ingredients?: CookingModeStepIngredients | null;
};

export type CookingModeStepHeadings = {
  /** Heading for a step's own referenced-ingredients panel. */
  forThisStep: string;
  /**
   * Heading for the first step's panel when it also gathers the recipe's
   * unreferenced ingredients.
   */
  miseEnPlace: string;
};

export const buildCookingModeSteps = (
  instructions: Pick<
    Instruction,
    'stepNumber' | 'body' | 'ingredientReferences'
  >[],
  ingredients: Ingredient[],
  scaleFactor: number,
  headings: CookingModeStepHeadings,
): CookingModeStep[] => {
  const orderedIngredients = sortIngredientsByOrder(ingredients);
  const byId = new Map(
    orderedIngredients.map(ingredient => [ingredient.id, ingredient]),
  );
  const steps = [...instructions].sort((a, b) => a.stepNumber - b.stepNumber);

  const referencedIds = new Set(
    steps.flatMap(step =>
      (step.ingredientReferences ?? []).filter(id => byId.has(id)),
    ),
  );

  // No links at all: leave the field absent so the DS page falls
  // back to the page-level full-list panel on every step.
  if (referencedIds.size === 0) {
    return steps.map(step => ({stepNumber: step.stepNumber, body: step.body}));
  }

  const unreferenced = orderedIngredients.filter(
    ingredient => !referencedIds.has(ingredient.id),
  );

  const panelFor = (
    stepIngredients: Ingredient[],
    heading: string,
  ): CookingModeStepIngredients | null =>
    stepIngredients.length === 0
      ? null
      : {
          heading,
          lines: stepIngredients.map(ingredient =>
            formatScaledIngredientLine(ingredient, scaleFactor),
          ),
        };

  return steps.map((step, index) => {
    const own = orderedIngredients.filter(ingredient =>
      (step.ingredientReferences ?? []).includes(ingredient.id),
    );
    if (index === 0 && unreferenced.length > 0) {
      // Mise en place: the first step gathers everything no step
      // references, alongside its own ingredients, in sort order.
      const gatheredIds = new Set([
        ...own.map(ingredient => ingredient.id),
        ...unreferenced.map(ingredient => ingredient.id),
      ]);
      return {
        stepNumber: step.stepNumber,
        body: step.body,
        ingredients: panelFor(
          orderedIngredients.filter(ingredient =>
            gatheredIds.has(ingredient.id),
          ),
          headings.miseEnPlace,
        ),
      };
    }
    return {
      stepNumber: step.stepNumber,
      body: step.body,
      ingredients: panelFor(own, headings.forThisStep),
    };
  });
};
