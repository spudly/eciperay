import {
  applyIngredientLinkProposal,
  formIngredientLinkId,
  ingredientRowIdForKey,
  sortFormIngredientsByInstructionUse,
  toggleIngredientReference,
  unreferencedFormIngredients,
  withInstructionReferences,
  withoutIngredientReference,
} from './ingredientLinking.js';
import {
  applyLinkProposalWithRepairs,
  repairSignalsFromFormRows,
} from './ingredientLinkingRepairs.js';
import {
  formatResolvedCollectiveDisplay,
  formatRewordedStepDisplay,
  resolvedCollectiveDisplays,
} from './resolvedCollectives.js';
import type {FormIngredientRow, FormInstructionRow} from './recipeFormRows.js';

const ingredient = (
  overrides: Partial<FormIngredientRow>,
): FormIngredientRow => ({
  key: 'k-flour',
  sortOrder: 0,
  name: 'Flour',
  quantity: null,
  unit: null,
  notes: null,
  isOptional: false,
  ...overrides,
});

const ingredients: FormIngredientRow[] = [
  ingredient({key: 'k-flour', id: 'i-flour', name: 'Flour', sortOrder: 0}),
  ingredient({key: 'k-sugar', name: 'Sugar', sortOrder: 1}),
  ingredient({key: 'k-salt', id: 'i-salt', name: 'Salt', sortOrder: 2}),
  ingredient({key: 'k-draft', name: '  ', sortOrder: 3}),
];

const instruction = (
  overrides: Partial<FormInstructionRow>,
): FormInstructionRow => ({
  key: 's-1',
  stepNumber: 1,
  body: 'Mix',
  ingredientReferences: [],
  ...overrides,
});

describe('formIngredientLinkId', () => {
  test('prefers the persisted id, falls back to the row key', () => {
    expect(
      formIngredientLinkId(ingredient({key: 'k-flour', id: 'i-flour'})),
    ).toBe('i-flour');
    expect(formIngredientLinkId(ingredient({key: 'k-sugar'}))).toBe('k-sugar');
  });
});

describe('ingredientRowIdForKey', () => {
  test('returns UUID keys, rejects fallback keys', () => {
    expect(
      ingredientRowIdForKey('123e4567-e89b-42d3-a456-426614174000'),
    ).toBe('123e4567-e89b-42d3-a456-426614174000');
    expect(ingredientRowIdForKey('form-row-3')).toBeUndefined();
    expect(ingredientRowIdForKey('i-flour')).toBeUndefined();
  });
});

describe('toggleIngredientReference', () => {
  test('adds a link, ordered by ingredient-list order', () => {
    expect(
      toggleIngredientReference(ingredients, ['i-salt'], 'i-flour'),
    ).toEqual(['i-flour', 'i-salt']);
  });

  test('removes an existing link', () => {
    expect(
      toggleIngredientReference(ingredients, ['i-flour', 'i-salt'], 'i-flour'),
    ).toEqual(['i-salt']);
  });

  test('treats undefined references as empty', () => {
    expect(toggleIngredientReference(ingredients, undefined, 'k-sugar')).toEqual(
      ['k-sugar'],
    );
  });

  test('drops references to ingredients no longer in the list', () => {
    expect(
      toggleIngredientReference(ingredients, ['gone-id'], 'i-salt'),
    ).toEqual(['i-salt']);
  });
});

describe('withInstructionReferences / withoutIngredientReference', () => {
  const instructions = [
    instruction({key: 's-1', ingredientReferences: ['i-flour']}),
    instruction({key: 's-2', stepNumber: 2, ingredientReferences: ['i-flour']}),
  ];

  test('sets references on the targeted row only', () => {
    const next = withInstructionReferences(instructions, 's-2', ['i-salt']);
    expect(next.map(row => row.ingredientReferences)).toEqual([
      ['i-flour'],
      ['i-salt'],
    ]);
  });

  test('removing an ingredient strips its id from every step', () => {
    const next = withoutIngredientReference(instructions, 'i-flour');
    expect(next.map(row => row.ingredientReferences)).toEqual([[], []]);
  });

  test('leaves steps that do not reference the ingredient untouched', () => {
    const mixed = [
      instruction({key: 's-1', ingredientReferences: ['i-flour']}),
      instruction({key: 's-2', stepNumber: 2, ingredientReferences: ['i-salt']}),
    ];
    const next = withoutIngredientReference(mixed, 'i-flour');
    expect(next.map(row => row.ingredientReferences)).toEqual([
      [],
      ['i-salt'],
    ]);
    expect(next[1]).toBe(mixed[1]);
  });

  test('leaves a step with no references at all untouched', () => {
    const bare = instruction({key: 's-9', ingredientReferences: undefined});
    const next = withoutIngredientReference([bare], 'i-flour');
    expect(next[0]).toBe(bare);
    expect(next[0]?.ingredientReferences).toBeUndefined();
  });
});

describe('unreferencedFormIngredients', () => {
  test('lists named ingredients no step references', () => {
    const instructions = [
      instruction({ingredientReferences: ['i-flour', 'k-sugar']}),
    ];
    expect(
      unreferencedFormIngredients(ingredients, instructions).map(row => row.name),
    ).toEqual(['Salt']);
  });

  test('treats a step with no references as referencing nothing', () => {
    const instructions = [
      instruction({ingredientReferences: undefined}),
    ];
    expect(
      unreferencedFormIngredients(ingredients, instructions).map(row => row.name),
    ).toEqual(['Flour', 'Sugar', 'Salt']);
  });
});

describe('applyIngredientLinkProposal', () => {
  test('applies proposed links keyed by row key, ordered and validated', () => {
    const instructions = [
      instruction({key: 's-1'}),
      instruction({key: 's-2', stepNumber: 2, ingredientReferences: ['i-salt']}),
    ];
    const next = applyIngredientLinkProposal(ingredients, instructions, {
      links: [
        {instructionId: 's-1', ingredientIds: ['i-salt', 'unknown', 'i-flour']},
      ],
      unreferencedIngredientIds: ['k-sugar'],
    });
    expect(next.map(row => row.ingredientReferences)).toEqual([
      ['i-flour', 'i-salt'],
      // Steps the proposal omits keep their current references.
      ['i-salt'],
    ]);
  });

  test('applying a proposal also applies its reworded step text (#1081 final tranche)', () => {
    const instructions = [
      instruction({key: 's-1', body: 'Add the dry goods.'}),
      instruction({key: 's-2', stepNumber: 2, body: 'Stir well.'}),
    ];
    const next = applyIngredientLinkProposal(ingredients, instructions, {
      links: [{instructionId: 's-1', ingredientIds: ['i-flour', 'i-salt']}],
      unreferencedIngredientIds: [],
      rewordedSteps: [
        {instructionId: 's-1', text: 'Add the flour and salt.'},
      ],
    });
    expect(next.map(row => row.body)).toEqual([
      'Add the flour and salt.',
      // Steps with no rewording keep their original text.
      'Stir well.',
    ]);
  });

  test('applies a rewording to a step the proposal gives no links for (#1081 final tranche)', () => {
    const instructions = [
      instruction({
        key: 's-1',
        body: 'Add the dry goods.',
        ingredientReferences: ['i-flour'],
      }),
      instruction({key: 's-2', stepNumber: 2, body: 'Stir well.'}),
    ];
    const next = applyIngredientLinkProposal(ingredients, instructions, {
      links: [],
      unreferencedIngredientIds: [],
      rewordedSteps: [
        {instructionId: 's-1', text: 'Add the flour and salt.'},
      ],
    });
    // The rewording replaces the step body, and the step's existing
    // references pass through untouched (no proposed links to apply).
    expect(next[0]?.body).toBe('Add the flour and salt.');
    expect(next[0]?.ingredientReferences).toEqual(['i-flour']);
    // A step with neither links nor a rewording is returned as-is.
    expect(next[1]).toBe(instructions[1]);
  });
});

describe('resolvedCollectiveDisplays (#1081 tranche 2b)', () => {
  const steps = [
    instruction({key: 's-1', stepNumber: 1}),
    instruction({key: 's-2', stepNumber: 2}),
  ];

  test('maps a resolution to its step number and expanded ingredient names', () => {
    const displays = resolvedCollectiveDisplays(ingredients, steps, [
      {
        instructionId: 's-2',
        term: ' the dry goods ',
        ingredientIds: ['i-flour', 'i-salt'],
      },
    ]);
    expect(displays).toEqual([
      {
        instructionId: 's-2',
        term: 'the dry goods',
        stepNumber: 2,
        ingredientNames: ['Flour', 'Salt'],
      },
    ]);
    const [display] = displays;
    if (!display) {
      throw new Error('expected one resolved collective display');
    }
    expect(formatResolvedCollectiveDisplay(display)).toBe(
      'Step 2: "the dry goods" → Flour, Salt',
    );
  });

  test('carries the proposed reworded text for the step (#1081 final tranche)', () => {
    const displays = resolvedCollectiveDisplays(
      ingredients,
      steps,
      [
        {
          instructionId: 's-2',
          term: 'the dry goods',
          ingredientIds: ['i-flour', 'i-salt'],
        },
      ],
      [{instructionId: 's-2', text: 'Add the flour and salt.'}],
    );
    expect(displays[0]?.rewordedText).toBe('Add the flour and salt.');
    const [display] = displays;
    if (!display) {
      throw new Error('expected one resolved collective display');
    }
    expect(formatRewordedStepDisplay(display)).toBe(
      'Step 2 reworded: Add the flour and salt.',
    );
  });

  test('formats no rewording line when none was proposed for the step', () => {
    const displays = resolvedCollectiveDisplays(ingredients, steps, [
      {
        instructionId: 's-2',
        term: 'the dry goods',
        ingredientIds: ['i-flour', 'i-salt'],
      },
    ]);
    const [display] = displays;
    if (!display) {
      throw new Error('expected one resolved collective display');
    }
    expect(display.rewordedText).toBeUndefined();
    expect(formatRewordedStepDisplay(display)).toBeUndefined();
  });

  test('resolves unsaved rows by their row key', () => {
    const displays = resolvedCollectiveDisplays(ingredients, steps, [
      {
        instructionId: 's-1',
        term: 'seasonings',
        ingredientIds: ['k-sugar', 'i-salt'],
      },
    ]);
    expect(displays[0]?.ingredientNames).toEqual(['Sugar', 'Salt']);
  });

  test('drops ghost steps, blank terms, and expansions under two named ingredients', () => {
    expect(
      resolvedCollectiveDisplays(ingredients, steps, [
        {instructionId: 's-ghost', term: 'goods', ingredientIds: ['i-flour', 'i-salt']},
        {instructionId: 's-1', term: '  ', ingredientIds: ['i-flour', 'i-salt']},
        {instructionId: 's-1', term: 'flour', ingredientIds: ['i-flour', 'gone']},
      ]),
    ).toEqual([]);
    expect(resolvedCollectiveDisplays(ingredients, steps)).toEqual([]);
  });
});

describe('sortFormIngredientsByInstructionUse', () => {
  test('orders rows by first use, unreferenced rows last in their relative order', () => {
    const rows = sortFormIngredientsByInstructionUse(ingredients, [
      instruction({key: 's-1', ingredientReferences: ['i-salt']}),
      instruction({key: 's-2', ingredientReferences: ['i-flour']}),
    ]);
    expect(rows.map(row => row.key)).toEqual([
      'k-salt',
      'k-flour',
      'k-sugar',
      'k-draft',
    ]);
  });

  test('resolves references to unsaved rows by their row key', () => {
    const rows = sortFormIngredientsByInstructionUse(ingredients, [
      instruction({key: 's-1', ingredientReferences: ['k-sugar']}),
    ]);
    expect(rows[0]?.key).toBe('k-sugar');
  });

  test('ignores steps that carry no references while sorting by the rest', () => {
    const rows = sortFormIngredientsByInstructionUse(ingredients, [
      instruction({key: 's-0', ingredientReferences: undefined}),
      instruction({key: 's-1', ingredientReferences: ['i-salt']}),
    ]);
    expect(rows.map(row => row.key)).toEqual([
      'k-salt',
      'k-flour',
      'k-sugar',
      'k-draft',
    ]);
  });

  test('returns the rows unchanged when nothing is referenced', () => {
    expect(
      sortFormIngredientsByInstructionUse(ingredients, [
        instruction({key: 's-1', ingredientReferences: []}),
      ]),
    ).toBe(ingredients);
  });

  test('keeps canonical order when a heading row pins its group (#896)', () => {
    const grouped: FormIngredientRow[] = [
      ingredient({key: 'k-flour', id: 'i-flour', name: 'Flour', sortOrder: 0}),
      ingredient({
        key: 'k-heading',
        name: 'For the sauce',
        sortOrder: 1,
        kind: 'heading',
      }),
      ingredient({key: 'k-salt', id: 'i-salt', name: 'Salt', sortOrder: 2}),
    ];
    const rows = sortFormIngredientsByInstructionUse(grouped, [
      instruction({key: 's-1', ingredientReferences: ['i-salt']}),
      instruction({key: 's-2', ingredientReferences: ['i-flour']}),
    ]);
    expect(rows).toBe(grouped);
  });
});

describe('repair pass (#1083)', () => {
  const repairIngredients: FormIngredientRow[] = [
    ingredient({key: 'k-pasta', id: 'i-pasta', name: 'Pasta', sortOrder: 0}),
    ingredient({key: 'k-tomato', id: 'i-tomato', name: 'Tomatoes', sortOrder: 1}),
  ];
  const repairInstructions: FormInstructionRow[] = [
    instruction({
      key: 's-1',
      stepNumber: 1,
      body: 'Boil the pasta.',
      ingredientReferences: ['i-pasta'],
    }),
    instruction({
      key: 's-2',
      stepNumber: 2,
      body: 'Pour the sauce over the pasta.',
      ingredientReferences: ['i-pasta'],
    }),
  ];

  test('repairSignalsFromFormRows maps the missing-step warning to a signal', () => {
    expect(
      repairSignalsFromFormRows(repairIngredients, repairInstructions),
    ).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        instructionId: 's-2',
      },
    ]);
  });

  test('applyLinkProposalWithRepairs adds the repaired rows, then applies links', () => {
    const repairId = '123e4567-e89b-12d3-a456-426614174000';
    const applied = applyLinkProposalWithRepairs(
      repairIngredients,
      repairInstructions,
      {
        links: [
          {instructionId: 's-1', ingredientIds: ['i-pasta']},
          {instructionId: repairId, ingredientIds: ['i-tomato']},
          {instructionId: 's-2', ingredientIds: ['i-pasta']},
        ],
        unreferencedIngredientIds: [],
        repairs: {
          addedIngredients: [],
          addedSteps: [
            {id: repairId, body: 'Simmer the tomatoes into a sauce.', afterInstructionId: 's-1', aiAdded: true},
          ],
          source: 'ai',
        },
      },
    );
    expect(applied.instructions.map(row => row.key)).toEqual([
      's-1',
      repairId,
      's-2',
    ]);
    expect(applied.instructions[1]?.body).toBe(
      'Simmer the tomatoes into a sauce.',
    );
    expect(applied.instructions[1]?.ingredientReferences).toEqual(['i-tomato']);
  });

  test('repairSignalsFromFormRows maps a missing-ingredient warning to a signal', () => {
    const flourOnly: FormIngredientRow[] = [
      ingredient({key: 'k-flour', id: 'i-flour', name: 'Flour', sortOrder: 0}),
    ];
    const mentioningButter: FormInstructionRow[] = [
      instruction({
        key: 's-1',
        stepNumber: 1,
        body: 'Whisk the flour, then fold in the butter.',
        ingredientReferences: ['i-flour'],
      }),
    ];
    expect(repairSignalsFromFormRows(flourOnly, mentioningButter)).toEqual([
      {
        kind: 'missing-ingredient',
        ingredientName: 'butter',
        instructionId: 's-1',
      },
    ]);
  });

  test('repairSignalsFromFormRows maps warnings from a row without stored references', () => {
    const flourOnly: FormIngredientRow[] = [
      ingredient({key: 'k-flour', id: 'i-flour', name: 'Flour', sortOrder: 0}),
    ];
    const noReferences: FormInstructionRow[] = [
      instruction({
        key: 's-1',
        stepNumber: 1,
        body: 'Whisk the flour, then fold in the butter.',
        ingredientReferences: undefined,
      }),
    ];
    expect(repairSignalsFromFormRows(flourOnly, noReferences)).toEqual([
      {
        kind: 'missing-ingredient',
        ingredientName: 'butter',
        instructionId: 's-1',
      },
    ]);
  });

  test('repairSignalsFromFormRows carries the implicated ingredient for an unmentioned preparation', () => {
    const withSauce: FormIngredientRow[] = [
      ...repairIngredients,
      ingredient({
        key: 'k-sauce',
        id: 'i-sauce',
        name: 'Tomato sauce',
        sortOrder: 2,
      }),
    ];
    expect(repairSignalsFromFormRows(withSauce, repairInstructions)).toEqual([
      {
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientId: 'i-sauce',
        ingredientName: 'Tomato sauce',
      },
    ]);
  });

  test('applyLinkProposalWithRepairs without repairs applies the links alone', () => {
    const applied = applyLinkProposalWithRepairs(
      repairIngredients,
      repairInstructions,
      {
        links: [{instructionId: 's-2', ingredientIds: ['i-tomato']}],
        unreferencedIngredientIds: [],
      },
    );
    expect(applied.ingredients).toBe(repairIngredients);
    expect(applied.instructions[1]?.ingredientReferences).toEqual([
      'i-tomato',
    ]);
  });

  test('applyLinkProposalWithRepairs with empty repairs applies the links alone', () => {
    const applied = applyLinkProposalWithRepairs(
      repairIngredients,
      repairInstructions,
      {
        links: [{instructionId: 's-1', ingredientIds: ['i-tomato']}],
        unreferencedIngredientIds: [],
        repairs: {addedIngredients: [], addedSteps: [], source: 'ai'},
      },
    );
    expect(applied.ingredients).toBe(repairIngredients);
    expect(applied.instructions[0]?.ingredientReferences).toEqual([
      'i-tomato',
    ]);
  });

  test('applyLinkProposalWithRepairs appends a repaired step with no known anchor at the end', () => {
    const applied = applyLinkProposalWithRepairs(
      repairIngredients,
      repairInstructions,
      {
        links: [],
        unreferencedIngredientIds: [],
        repairs: {
          addedIngredients: [],
          addedSteps: [
            {id: 'repair-end', body: 'Rest the pasta.', aiAdded: true},
            {
              id: 'repair-unknown-anchor',
              body: 'Serve warm.',
              afterInstructionId: 's-missing',
              aiAdded: true,
            },
          ],
          source: 'ai',
        },
      },
    );
    expect(applied.instructions.map(row => row.key)).toEqual([
      's-1',
      's-2',
      'repair-end',
      'repair-unknown-anchor',
    ]);
  });

  test('applyLinkProposalWithRepairs adds a repaired ingredient row whose ID is not a UUID without stamping an id', () => {
    const applied = applyLinkProposalWithRepairs(
      repairIngredients,
      repairInstructions,
      {
        links: [],
        unreferencedIngredientIds: [],
        repairs: {
          addedIngredients: [
            {id: 'repair-garlic', name: 'Garlic', aiAdded: true},
          ],
          addedSteps: [],
          source: 'ai',
        },
      },
    );
    const added = applied.ingredients.find(row => row.key === 'repair-garlic');
    expect(added).toMatchObject({name: 'Garlic', notes: null});
    expect(added && 'id' in added).toBe(false);
  });

  test('applyLinkProposalWithRepairs adds a repaired ingredient row with its quantity in notes', () => {
    const repairId = '123e4567-e89b-12d3-a456-426614174001';
    const applied = applyLinkProposalWithRepairs(
      repairIngredients,
      repairInstructions,
      {
        links: [{instructionId: 's-2', ingredientIds: [repairId]}],
        unreferencedIngredientIds: [],
        repairs: {
          addedIngredients: [
            {id: repairId, name: 'Garlic', quantityText: '2 cloves', aiAdded: true},
          ],
          addedSteps: [],
          source: 'ai',
        },
      },
    );
    const added = applied.ingredients.find(row => row.key === repairId);
    expect(added).toMatchObject({name: 'Garlic', notes: '2 cloves', id: repairId});
    expect(applied.instructions[1]?.ingredientReferences).toEqual([repairId]);
  });
});
