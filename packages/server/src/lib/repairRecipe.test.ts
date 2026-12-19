import {
  applyRepairsToRecipe,
  combineRepairs,
  repairsCoverSignals,
  repairsFromReparse,
  validateAiRepairs,
  type RepairSignal,
} from './repairRecipe.js';

const ingredients = [
  {id: 'ing-pasta', name: 'pasta'},
  {id: 'ing-tomato', name: 'tomatoes'},
];
const instructions = [
  {id: 'step-1', body: 'Boil the pasta.'},
  {id: 'step-2', body: 'Pour the sauce over the pasta.'},
];
let counter = 0;
const makeId = () => `new-${++counter}`;
beforeEach(() => {
  counter = 0;
});

describe('repairsFromReparse (#1083)', () => {
  it('recovers a missing ingredient and a missing step from the source', () => {
    const signals: RepairSignal[] = [
      {kind: 'missing-ingredient', ingredientName: 'garlic'},
      {kind: 'missing-step', preparationTerm: 'sauce'},
    ];
    const {repairs, remaining} = repairsFromReparse(
      signals,
      {
        ingredients: ['pasta', 'tomatoes', 'garlic'],
        instructions: [
          'Boil the pasta.',
          'Simmer the tomatoes into a sauce.',
          'Pour the sauce over the pasta.',
        ],
      },
      ingredients,
      instructions,
      makeId,
    );
    expect(remaining).toEqual([]);
    expect(repairs.source).toBe('reparse');
    expect(repairs.addedIngredients).toEqual([
      {id: 'new-1', name: 'garlic', aiAdded: false},
    ]);
    expect(repairs.addedSteps).toEqual([
      {id: 'new-2', body: 'Simmer the tomatoes into a sauce.', aiAdded: false},
    ]);
    expect(repairsCoverSignals(signals, repairs)).toBe(true);
  });

  it('leaves signals the reparse does not recover for AI completion', () => {
    const signals: RepairSignal[] = [
      {kind: 'missing-ingredient', ingredientName: 'garlic'},
    ];
    const {repairs, remaining} = repairsFromReparse(
      signals,
      {ingredients: ['pasta'], instructions: []},
      ingredients,
      instructions,
      makeId,
    );
    expect(repairs.source).toBe('none');
    expect(remaining).toEqual(signals);
  });

  it('does not re-add an ingredient the recipe already lists', () => {
    const signals: RepairSignal[] = [
      {kind: 'missing-ingredient', ingredientName: 'pasta'},
    ];
    const {remaining} = repairsFromReparse(
      signals,
      {ingredients: ['pasta'], instructions: []},
      ingredients,
      instructions,
      makeId,
    );
    expect(remaining).toEqual(signals);
  });
});

describe('validateAiRepairs (#1083)', () => {
  it('keeps a sensible missing ingredient and a step referencing existing ingredients', () => {
    const repairs = validateAiRepairs(
      {
        addedIngredients: [{name: 'garlic', quantityText: '3 cloves'}],
        addedSteps: [
          {body: 'Simmer the tomatoes into a sauce.', afterInstructionId: 'step-1'},
        ],
      },
      ingredients,
      instructions,
      makeId,
    );
    expect(repairs.source).toBe('ai');
    expect(repairs.addedIngredients).toEqual([
      {id: 'new-1', name: 'garlic', quantityText: '3 cloves', aiAdded: true},
    ]);
    expect(repairs.addedSteps).toEqual([
      {
        id: 'new-2',
        body: 'Simmer the tomatoes into a sauce.',
        afterInstructionId: 'step-1',
        aiAdded: true,
      },
    ]);
  });

  it('drops duplicate ingredient names and steps referencing no known ingredient', () => {
    const repairs = validateAiRepairs(
      {
        addedIngredients: [{name: 'Pasta'}, {name: 'basil'}, {name: 'Basil'}],
        addedSteps: [
          {body: 'Preheat the oven to 200C.'},
          {body: 'Boil the pasta.'},
        ],
      },
      ingredients,
      instructions,
      makeId,
    );
    expect(repairs.addedIngredients.map(i => i.name)).toEqual(['basil']);
    // "Preheat" references nothing; "Boil the pasta" duplicates a step.
    expect(repairs.addedSteps).toEqual([]);
  });
});

describe('combineRepairs + applyRepairsToRecipe (#1083)', () => {
  it('merges repairs into the working recipe before linking', () => {
    const combined = combineRepairs(
      {addedIngredients: [{id: 'r-1', name: 'garlic', aiAdded: false}], addedSteps: [], source: 'reparse'},
      {
        addedIngredients: [],
        addedSteps: [{id: 'r-2', body: 'Simmer the tomatoes into a sauce.', afterInstructionId: 'step-1', aiAdded: true}],
        source: 'ai',
      },
    );
    expect(combined.source).toBe('mixed');
    const merged = applyRepairsToRecipe(ingredients, instructions, combined);
    expect(merged.ingredients.map(i => i.name)).toEqual([
      'pasta',
      'tomatoes',
      'garlic',
    ]);
    expect(merged.instructions.map(i => i.id)).toEqual([
      'step-1',
      'r-2',
      'step-2',
    ]);
  });
});

describe('repairsFromReparse / applyRepairsToRecipe uncovered paths (#1285 tranche 5)', () => {
  it('leaves a missing-step signal unrecovered when no reparsed step mentions the term', () => {
    const signals: RepairSignal[] = [
      {kind: 'missing-step', preparationTerm: 'sauce'},
    ];
    const {repairs, remaining} = repairsFromReparse(
      signals,
      {ingredients: ['pasta'], instructions: ['Boil the pasta.']},
      ingredients,
      instructions,
      makeId,
    );
    expect(repairs.addedSteps).toEqual([]);
    expect(repairs.source).toBe('none');
    expect(remaining).toEqual(signals);
  });

  it('appends an added step with no anchor at the end of the instructions', () => {
    const merged = applyRepairsToRecipe(ingredients, instructions, {
      addedIngredients: [],
      addedSteps: [{id: 'r-9', body: 'Rest the pasta.', aiAdded: true}],
      source: 'ai',
    });
    expect(merged.instructions.map(i => i.id)).toEqual([
      'step-1',
      'step-2',
      'r-9',
    ]);
  });

  it('appends an added step whose anchor id no longer exists', () => {
    const merged = applyRepairsToRecipe(ingredients, instructions, {
      addedIngredients: [],
      addedSteps: [
        {
          id: 'r-10',
          body: 'Rest the pasta.',
          afterInstructionId: 'step-gone',
          aiAdded: true,
        },
      ],
      source: 'ai',
    });
    expect(merged.instructions.map(i => i.id)).toEqual([
      'step-1',
      'step-2',
      'r-10',
    ]);
  });
});

describe('validateAiRepairs unknown step anchor (#1285 tranche 9)', () => {
  it('omits afterInstructionId when the anchor step does not exist', () => {
    const repairs = validateAiRepairs(
      {
        addedIngredients: [],
        addedSteps: [
          {
            body: 'Simmer the tomatoes into a sauce.',
            afterInstructionId: 'step-ghost',
          },
        ],
      },
      ingredients,
      instructions,
      makeId,
    );
    expect(repairs.addedSteps).toHaveLength(1);
    expect(repairs.addedSteps[0]).not.toHaveProperty('afterInstructionId');
  });
});
