import {missingStepSignalsForRecipe} from './repairRecipe.js';

/**
 * Coverage for the stored-data missing-step signal derivation
 * (#1285 tranche 2): the pure function behind the repair pass had
 * no direct tests — every branch (unreferenced preparation
 * ingredients, steps that use a preparation nobody makes, the
 * "stir in" phrasing, dedupe by term) is exercised here.
 */
describe('missingStepSignalsForRecipe (#1285)', () => {
  it('flags an unreferenced preparation ingredient when other ingredients are referenced', () => {
    const signals = missingStepSignalsForRecipe(
      [
        {id: 'ing-pasta', name: 'pasta'},
        {id: 'ing-sauce', name: 'tomato sauce'},
      ],
      [
        {
          id: 'step-1',
          body: 'Boil the pasta.',
          ingredientReferences: ['ing-pasta'],
        },
      ],
    );
    expect(signals).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientId: 'ing-sauce',
        ingredientName: 'tomato sauce',
      },
    ]);
  });

  it('emits at most one signal per preparation term', () => {
    const signals = missingStepSignalsForRecipe(
      [
        {id: 'ing-pasta', name: 'pasta'},
        {id: 'ing-sauce-1', name: 'tomato sauce'},
        {id: 'ing-sauce-2', name: 'spicy sauce'},
      ],
      [
        {
          id: 'step-1',
          body: 'Boil the pasta.',
          ingredientReferences: ['ing-pasta'],
        },
      ],
    );
    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({preparationTerm: 'sauce'});
  });

  it('does not flag a preparation ingredient that a step references', () => {
    const signals = missingStepSignalsForRecipe(
      [
        {id: 'ing-pasta', name: 'pasta'},
        {id: 'ing-sauce', name: 'tomato sauce'},
      ],
      [
        {
          id: 'step-1',
          body: 'Boil the pasta.',
          ingredientReferences: ['ing-pasta', 'ing-sauce'],
        },
      ],
    );
    expect(signals).toEqual([]);
  });

  it('ignores references to ingredients the recipe does not list', () => {
    // With no valid references at all, the unreferenced-ingredient
    // arm stays silent (it only runs once linking exists).
    const signals = missingStepSignalsForRecipe(
      [{id: 'ing-sauce', name: 'tomato sauce'}],
      [
        {
          id: 'step-1',
          body: 'Boil the water.',
          ingredientReferences: ['ing-ghost'],
        },
      ],
    );
    expect(signals).toEqual([]);
  });

  it('flags a step that uses a preparation no step performs', () => {
    const signals = missingStepSignalsForRecipe(
      [
        {id: 'ing-pasta', name: 'pasta'},
        {id: 'ing-sauce', name: 'tomato sauce'},
      ],
      [
        {id: 'step-1', body: 'Boil the pasta.', ingredientReferences: []},
        {
          id: 'step-2',
          body: 'Pour the sauce over the pasta.',
          ingredientReferences: [],
        },
      ],
    );
    expect(signals).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientId: 'ing-sauce',
        ingredientName: 'tomato sauce',
        instructionId: 'step-2',
      },
    ]);
  });

  it('flags a used preparation even when no listed ingredient names it', () => {
    const signals = missingStepSignalsForRecipe(
      [{id: 'ing-pasta', name: 'pasta'}],
      [
        {
          id: 'step-1',
          body: 'Drizzle the glaze over the pasta.',
          ingredientReferences: [],
        },
      ],
    );
    expect(signals).toEqual([
      {kind: 'missing-step', preparationTerm: 'glaze', instructionId: 'step-1'},
    ]);
  });

  it('stays silent when a step performs the preparation', () => {
    const signals = missingStepSignalsForRecipe(
      [{id: 'ing-tomato', name: 'tomatoes'}],
      [
        {id: 'step-1', body: 'Whisk the tomatoes into a dressing.', ingredientReferences: []},
        {id: 'step-2', body: 'Pour the dressing over the salad.', ingredientReferences: []},
      ],
    );
    expect(signals).toEqual([]);
  });

  it('treats "stir in" as using the preparation but plain "stir" as not', () => {
    const stirredIn = missingStepSignalsForRecipe(
      [{id: 'ing-pasta', name: 'pasta'}],
      [
        {
          id: 'step-1',
          body: 'Stir in the sauce at the end.',
          ingredientReferences: [],
        },
      ],
    );
    expect(stirredIn).toHaveLength(1);
    const stirredPlain = missingStepSignalsForRecipe(
      [{id: 'ing-pasta', name: 'pasta'}],
      [
        {
          id: 'step-1',
          body: 'Stir the sauce gently.',
          ingredientReferences: [],
        },
      ],
    );
    expect(stirredPlain).toEqual([]);
  });

  it('does not repeat a term already flagged from the ingredient arm', () => {
    const signals = missingStepSignalsForRecipe(
      [
        {id: 'ing-pasta', name: 'pasta'},
        {id: 'ing-sauce', name: 'tomato sauce'},
      ],
      [
        {
          id: 'step-1',
          body: 'Boil the pasta.',
          ingredientReferences: ['ing-pasta'],
        },
        {
          id: 'step-2',
          body: 'Pour the sauce over the pasta.',
          ingredientReferences: ['ing-pasta'],
        },
      ],
    );
    expect(signals).toHaveLength(1);
    expect(signals[0]?.instructionId).toBeUndefined();
  });
});

describe('missingStepSignalsForRecipe reference-less instructions (#1285 tranche 9)', () => {
  it('treats an instruction without ingredientReferences as referencing nothing', () => {
    const signals = missingStepSignalsForRecipe(
      [
        {id: 'ing-pasta', name: 'pasta'},
        {id: 'ing-sauce', name: 'tomato sauce'},
      ],
      [
        {id: 'step-1', body: 'Boil the pasta.', ingredientReferences: ['ing-pasta']},
        {id: 'step-2', body: 'Serve.'},
      ],
    );
    expect(signals).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientId: 'ing-sauce',
        ingredientName: 'tomato sauce',
      },
    ]);
  });
});
