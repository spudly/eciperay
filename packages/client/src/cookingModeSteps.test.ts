import type {Ingredient, Instruction} from '@eciperay/types';

import {buildCookingModeSteps} from './cookingModeSteps.js';

const headings = {forThisStep: 'For this step', miseEnPlace: 'Mise en place'};

const ingredient = (overrides: Partial<Ingredient>): Ingredient => ({
  id: 'i-1',
  recipeVersionId: 'v-1',
  sortOrder: 0,
  kind: 'ingredient',
  name: 'Flour',
  quantity: 2,
  unit: 'cups',
  notes: null,
  isOptional: false,
  ...overrides,
});

const flour = ingredient({});
const salt = ingredient({
  id: 'i-2',
  sortOrder: 1,
  name: 'Salt',
  quantity: null,
  unit: null,
  isOptional: true,
});
const oil = ingredient({
  id: 'i-3',
  sortOrder: 2,
  name: 'Olive oil',
  quantity: 1,
  unit: 'tbsp',
});

const instruction = (
  overrides: Partial<Instruction>,
): Pick<Instruction, 'stepNumber' | 'body' | 'ingredientReferences'> => ({
  stepNumber: 1,
  body: 'Step body',
  ingredientReferences: [],
  ...overrides,
});

describe('buildCookingModeSteps', () => {
  test('leaves the field absent when the recipe has no links at all (page-level fallback)', () => {
    const steps = buildCookingModeSteps(
      [
        instruction({stepNumber: 2, body: 'Bake'}),
        instruction({stepNumber: 1, body: 'Mix'}),
      ],
      [flour, salt],
      1,
      headings,
    );
    expect(steps).toEqual([
      {stepNumber: 1, body: 'Mix'},
      {stepNumber: 2, body: 'Bake'},
    ]);
    expect(steps[0]).not.toHaveProperty('ingredients');
  });

  test('shows only the referenced ingredients per step, scaled and in sort order', () => {
    const steps = buildCookingModeSteps(
      [
        // Reference order is reversed on purpose: lines follow the
        // ingredients' sort order, not the reference order.
        instruction({
          stepNumber: 1,
          body: 'Mix',
          ingredientReferences: ['i-2', 'i-1'],
        }),
        instruction({
          stepNumber: 2,
          body: 'Fry',
          ingredientReferences: ['i-3'],
        }),
      ],
      [flour, salt, oil],
      2,
      headings,
    );
    expect(steps[0]?.ingredients).toEqual({
      heading: 'For this step',
      lines: ['4 cups Flour', 'Salt'],
    });
    expect(steps[1]?.ingredients).toEqual({
      heading: 'For this step',
      lines: ['2 tbsp Olive oil'],
    });
  });

  test('shows a divided ingredient’s full scaled line in each referencing step', () => {
    const steps = buildCookingModeSteps(
      [
        instruction({
          stepNumber: 1,
          body: 'Mix',
          ingredientReferences: ['i-1'],
        }),
        instruction({
          stepNumber: 2,
          body: 'Fold in',
          ingredientReferences: ['i-1', 'i-2'],
        }),
      ],
      [flour, salt],
      2,
      headings,
    );
    expect(steps[0]?.ingredients?.lines).toEqual(['4 cups Flour']);
    expect(steps[1]?.ingredients?.lines).toEqual(['4 cups Flour', 'Salt']);
  });

  test('hides the panel (explicit null) for a step referencing nothing in a linked recipe', () => {
    const steps = buildCookingModeSteps(
      [
        instruction({
          stepNumber: 1,
          body: 'Preheat the oven',
          ingredientReferences: [],
        }),
        instruction({
          stepNumber: 2,
          body: 'Mix',
          ingredientReferences: ['i-1', 'i-2'],
        }),
      ],
      [flour, salt],
      1,
      headings,
    );
    // No unreferenced ingredients exist, so the first step is a
    // plain panel-less step, not a mise en place group.
    expect(steps[0]?.ingredients).toBeNull();
    expect(steps[1]?.ingredients?.lines).toEqual(['2 cups Flour', 'Salt']);
  });

  test('gathers unreferenced ingredients into a mise en place group on the first step', () => {
    const steps = buildCookingModeSteps(
      [
        instruction({
          stepNumber: 1,
          body: 'Heat the oil',
          ingredientReferences: ['i-3'],
        }),
        instruction({
          stepNumber: 2,
          body: 'Mix',
          ingredientReferences: ['i-1'],
        }),
      ],
      [flour, salt, oil],
      1,
      headings,
    );
    // Salt is referenced by no step: it joins the first step's own
    // olive oil under the mise en place heading, in sort order.
    expect(steps[0]?.ingredients).toEqual({
      heading: 'Mise en place',
      lines: ['Salt', '1 tbsp Olive oil'],
    });
    expect(steps[1]?.ingredients).toEqual({
      heading: 'For this step',
      lines: ['2 cups Flour'],
    });
  });

  test('mise en place still renders when the first step references nothing itself', () => {
    const steps = buildCookingModeSteps(
      [
        instruction({
          stepNumber: 1,
          body: 'Preheat the oven',
          ingredientReferences: [],
        }),
        instruction({
          stepNumber: 2,
          body: 'Mix',
          ingredientReferences: ['i-1'],
        }),
      ],
      [flour, salt],
      1,
      headings,
    );
    expect(steps[0]?.ingredients).toEqual({
      heading: 'Mise en place',
      lines: ['Salt'],
    });
  });

  test('ignores references that name no ingredient of the version', () => {
    const steps = buildCookingModeSteps(
      [
        instruction({
          stepNumber: 1,
          body: 'Mix',
          ingredientReferences: ['i-gone'],
        }),
        instruction({stepNumber: 2, body: 'Bake', ingredientReferences: []}),
      ],
      [flour],
      1,
      headings,
    );
    // Only dangling references: the recipe counts as unlinked and
    // keeps the page-level fallback.
    expect(steps[0]).not.toHaveProperty('ingredients');
    expect(steps[1]).not.toHaveProperty('ingredients');
  });
});
