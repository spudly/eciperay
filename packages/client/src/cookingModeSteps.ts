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
 *
 * Section headings (#896 tranche 3): heading instruction rows pass through
 * with `kind: 'heading'` and no panel — the DS page banners the current
 * section on every step of the section and never stops on a heading — and
 * step names ride through as `title`. Heading ingredient rows never appear
 * in a panel, and the mise en place gathering lands on the first step row
 * even when a heading row leads the list.
 */
export type CookingModeStepIngredients = {heading: string; lines: string[]};

export type CookingModeStep = {
  stepNumber: number;
  body: string;
  /**
   * Row discriminator (#896 tranche 3, DS #1081): present only on
   * heading rows — a section heading (text in `body`) the DS page
   * renders as the section banner on every step of the section,
   * never as a stoppable step. Step rows omit the field, exactly
   * like the pre-#896 shape.
   */
  kind?: 'heading';
  /**
   * A step's name (#896 — HowToStep.name), present only when the
   * step carries one; the DS page renders it as the step title.
   */
  title?: string | null;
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

const panelFor = (
  stepIngredients: Ingredient[],
  heading: string,
  scaleFactor: number,
): CookingModeStepIngredients | null =>
  stepIngredients.length === 0
    ? null
    : {
        heading,
        lines: stepIngredients.map(ingredient =>
          formatScaledIngredientLine(ingredient, scaleFactor),
        ),
      };

type CookingModeInstruction = Pick<
  Instruction,
  'stepNumber' | 'body' | 'ingredientReferences' | 'kind' | 'title'
>;

type StepPanelContext = {
  orderedIngredients: Ingredient[];
  unreferenced: Ingredient[];
  scaleFactor: number;
  headings: CookingModeStepHeadings;
};

/** The DS step shape for one step row: title rides along only when set. */
const stepShape = (step: CookingModeInstruction): CookingModeStep => ({
  stepNumber: step.stepNumber,
  body: step.body,
  ...(step.title ? {title: step.title} : {}),
});

const miseEnPlaceStep = (
  step: CookingModeInstruction,
  own: Ingredient[],
  context: StepPanelContext,
): CookingModeStep => {
  // Mise en place: the first step gathers everything no step
  // references, alongside its own ingredients, in sort order.
  const gatheredIds = new Set([
    ...own.map(ingredient => ingredient.id),
    ...context.unreferenced.map(ingredient => ingredient.id),
  ]);
  return {
    ...stepShape(step),
    ingredients: panelFor(
      context.orderedIngredients.filter(ingredient =>
        gatheredIds.has(ingredient.id),
      ),
      context.headings.miseEnPlace,
      context.scaleFactor,
    ),
  };
};

const buildCookingModeStep = (
  step: CookingModeInstruction,
  isFirstStep: boolean,
  context: StepPanelContext,
): CookingModeStep => {
  const own = context.orderedIngredients.filter(ingredient =>
    step.ingredientReferences.includes(ingredient.id),
  );
  if (isFirstStep && context.unreferenced.length > 0) {
    return miseEnPlaceStep(step, own, context);
  }
  return {
    ...stepShape(step),
    ingredients: panelFor(
      own,
      context.headings.forThisStep,
      context.scaleFactor,
    ),
  };
};

const referencedIngredientIds = (
  steps: CookingModeInstruction[],
  byId: Map<string, Ingredient>,
): Set<string> =>
  new Set(
    steps.flatMap(step => step.ingredientReferences.filter(id => byId.has(id))),
  );

/** The DS step shape for one heading row: a section marker, never a step. */
const headingRowStep = (step: CookingModeInstruction): CookingModeStep => ({
  stepNumber: step.stepNumber,
  body: step.body,
  kind: 'heading',
});

const assembleSteps = (
  steps: CookingModeInstruction[],
  context: StepPanelContext,
): CookingModeStep[] => {
  // Heading rows pass through untouched (no panel, never a step);
  // the mise en place gathering lands on the first STEP row, which
  // is not necessarily the first row when a section heading leads.
  let firstStepSeen = false;
  return steps.map(step => {
    if (step.kind === 'heading') {
      return headingRowStep(step);
    }
    const isFirstStep = !firstStepSeen;
    firstStepSeen = true;
    return buildCookingModeStep(step, isFirstStep, context);
  });
};

export const buildCookingModeSteps = (
  instructions: CookingModeInstruction[],
  ingredients: Ingredient[],
  scaleFactor: number,
  headings: CookingModeStepHeadings,
): CookingModeStep[] => {
  // Heading ingredient rows (#896) are group markers, never panel
  // lines: panels are built from ingredient rows only.
  const orderedIngredients = sortIngredientsByOrder(ingredients).filter(
    ingredient => ingredient.kind !== 'heading',
  );
  const byId = new Map(
    orderedIngredients.map(ingredient => [ingredient.id, ingredient]),
  );
  const steps = [...instructions].sort((a, b) => a.stepNumber - b.stepNumber);
  const referencedIds = referencedIngredientIds(steps, byId);
  // No links at all: leave the field absent so the DS page falls
  // back to the page-level full-list panel on every step. Heading
  // rows still ride through so the page can banner their section.
  if (referencedIds.size === 0) {
    return steps.map(step =>
      step.kind === 'heading' ? headingRowStep(step) : stepShape(step),
    );
  }
  const unreferenced = orderedIngredients.filter(
    ingredient => !referencedIds.has(ingredient.id),
  );
  return assembleSteps(steps, {
    orderedIngredients,
    unreferenced,
    scaleFactor,
    headings,
  });
};
