import Anthropic from '@anthropic-ai/sdk';

import {
  anthropicCreateSpy,
  nockAnthropicMessage,
} from '../test/mockNockAnthropic.js';

import {
  LINK_INGREDIENTS_MAX_TOKENS,
  MATCHER_ONLY_LINKING_NOTICE,
  REPAIR_FAILED_NOTICE,
  linkIngredientsWithAi,
  mergeAiIngredientLinks,
} from './linkIngredientsWithAi.js';

const ingredients = [
  {id: 'ing-onion', name: 'yellow onion'},
  {id: 'ing-garlic', name: 'garlic'},
  {id: 'ing-carrot', name: 'carrots'},
  {id: 'ing-parsley', name: 'fresh parsley'},
];
const instructions = [
  {id: 'step-1', body: 'Chop the onion and garlic.'},
  {id: 'step-2', body: 'Add the vegetables and simmer.'},
  {id: 'step-3', body: 'Preheat the oven to 200C.'},
];

describe('mergeAiIngredientLinks', () => {
  it('unions the AI map with the matcher seed and orders by ingredient list', () => {
    const seed = new Map<string, string[]>([
      ['step-1', ['ing-onion', 'ing-garlic']],
      ['step-2', []],
      ['step-3', []],
    ]);
    const proposal = mergeAiIngredientLinks(ingredients, instructions, seed, [
      // AI catches the collective reference in step 2, out of list order.
      {instructionId: 'step-2', ingredientIds: ['ing-carrot', 'ing-onion']},
      {instructionId: 'step-3', ingredientIds: []},
    ]);
    expect(proposal.links).toEqual([
      {instructionId: 'step-1', ingredientIds: ['ing-onion', 'ing-garlic']},
      {instructionId: 'step-2', ingredientIds: ['ing-onion', 'ing-carrot']},
      {instructionId: 'step-3', ingredientIds: []},
    ]);
    expect(proposal.unreferencedIngredientIds).toEqual(['ing-parsley']);
  });

  it('drops unknown instruction/ingredient ids and dedupes', () => {
    const seed = new Map<string, string[]>([['step-1', ['ing-onion']]]);
    const proposal = mergeAiIngredientLinks(ingredients, instructions, seed, [
      {
        instructionId: 'step-1',
        ingredientIds: ['ing-garlic', 'ing-garlic', 'ing-ghost'],
      },
      {instructionId: 'step-ghost', ingredientIds: ['ing-parsley']},
    ]);
    expect(proposal.links[0]).toEqual({
      instructionId: 'step-1',
      ingredientIds: ['ing-onion', 'ing-garlic'],
    });
    // The ghost step's parsley link must not count as a reference.
    expect(proposal.unreferencedIngredientIds).toContain('ing-parsley');
  });

  it('orders seeded ids that are not in the ingredient list as position 0', () => {
    const seed = new Map<string, string[]>([
      ['step-1', ['ing-ghost-seed', 'ing-garlic']],
      ['step-2', ['ing-garlic', 'ing-ghost-seed']],
    ]);
    const proposal = mergeAiIngredientLinks(ingredients, instructions, seed, []);
    // The ghost seed id has no list position, so both orderings fall back
    // to 0 for it (as the first and as the second comparator operand).
    expect(proposal.links[0]?.ingredientIds).toContain('ing-ghost-seed');
    expect(proposal.links[1]?.ingredientIds).toContain('ing-ghost-seed');
  });

  it('validates reported collective resolutions against the merged links (#1081 tranche 2)', () => {
    const seed = new Map<string, string[]>([
      ['step-1', ['ing-onion', 'ing-garlic']],
      ['step-2', []],
      ['step-3', []],
    ]);
    const proposal = mergeAiIngredientLinks(
      ingredients,
      instructions,
      seed,
      [{instructionId: 'step-2', ingredientIds: ['ing-carrot', 'ing-onion']}],
      [
        // Valid: both ids landed in step 2's merged links; order is
        // normalized to ingredient-list order and the term is trimmed.
        {
          instructionId: 'step-2',
          term: ' vegetables ',
          ingredientIds: ['ing-carrot', 'ing-onion', 'ing-carrot'],
        },
        // Duplicate of the same step+term: dropped.
        {
          instructionId: 'step-2',
          term: 'Vegetables',
          ingredientIds: ['ing-onion', 'ing-carrot'],
        },
        // Only one member actually linked: not a collective.
        {
          instructionId: 'step-1',
          term: 'alliums',
          ingredientIds: ['ing-onion', 'ing-parsley'],
        },
        // Unknown step: dropped.
        {
          instructionId: 'step-ghost',
          term: 'vegetables',
          ingredientIds: ['ing-onion', 'ing-carrot'],
        },
        // Empty term: dropped.
        {
          instructionId: 'step-2',
          term: '  ',
          ingredientIds: ['ing-onion', 'ing-carrot'],
        },
      ],
    );
    expect(proposal.resolvedCollectives).toEqual([
      {
        instructionId: 'step-2',
        term: 'vegetables',
        ingredientIds: ['ing-onion', 'ing-carrot'],
      },
    ]);
  });

  it('reports no collective resolutions when the AI reports none', () => {
    const proposal = mergeAiIngredientLinks(ingredients, instructions, new Map(), []);
    expect(proposal.resolvedCollectives).toEqual([]);
  });

  it('falls back to the seed for instructions the AI omits', () => {
    const seed = new Map<string, string[]>([
      ['step-1', ['ing-onion', 'ing-garlic']],
    ]);
    const proposal = mergeAiIngredientLinks(
      ingredients,
      instructions,
      seed,
      [],
    );
    expect(proposal.links[0]?.ingredientIds).toEqual([
      'ing-onion',
      'ing-garlic',
    ]);
  });
});

describe('linkIngredientsWithAi', () => {
  it('returns the merged proposal from the Claude response', async () => {
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion', 'ing-garlic']},
          {
            instructionId: 'step-2',
            ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
          },
          {instructionId: 'step-3', ingredientIds: []},
        ],
      }),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.links[1]).toEqual({
      instructionId: 'step-2',
      ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
    });
    expect(proposal.unreferencedIngredientIds).toEqual(['ing-parsley']);
    expect(proposal.source).toBe('ai');
    expect(proposal.notice).toBeUndefined();
    // #1077: the old 2048-token budget truncated long recipes.
    expect(anthropicCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({max_tokens: LINK_INGREDIENTS_MAX_TOKENS}),
    );
    expect(LINK_INGREDIENTS_MAX_TOKENS).toBeGreaterThan(2048);
  });

  it('returns the validated collective resolutions from the Claude response (#1081 tranche 2)', async () => {
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion', 'ing-garlic']},
          {
            instructionId: 'step-2',
            ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
          },
          {instructionId: 'step-3', ingredientIds: []},
        ],
        resolvedCollectives: [
          {
            instructionId: 'step-2',
            term: 'vegetables',
            ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
          },
        ],
      }),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.resolvedCollectives).toEqual([
      {
        instructionId: 'step-2',
        term: 'vegetables',
        ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
      },
    ]);
    expect(proposal.source).toBe('ai');
  });

  it('falls back to the matcher-only proposal when the AI response does not parse (#1077)', async () => {
    nockAnthropicMessage('{"links": [{"instructionId": "step-1", "ingred');
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.source).toBe('matcher-only');
    expect(proposal.notice).toBe(MATCHER_ONLY_LINKING_NOTICE);
    expect(proposal.resolvedCollectives).toEqual([]);
    // The deterministic seed survives: explicit mentions still link.
    expect(proposal.links[0]).toEqual({
      instructionId: 'step-1',
      ingredientIds: ['ing-onion', 'ing-garlic'],
    });
    expect(proposal.links[1]).toEqual({
      instructionId: 'step-2',
      ingredientIds: [],
    });
    expect(proposal.unreferencedIngredientIds).toEqual([
      'ing-carrot',
      'ing-parsley',
    ]);
  });

  it('falls back to the matcher-only proposal on an Anthropic API error (#1077)', async () => {
    anthropicCreateSpy.mockRejectedValueOnce(
      new Anthropic.APIError(529, undefined, 'Overloaded', undefined),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.source).toBe('matcher-only');
    expect(proposal.notice).toBe(MATCHER_ONLY_LINKING_NOTICE);
    expect(proposal.links[0]?.ingredientIds).toEqual([
      'ing-onion',
      'ing-garlic',
    ]);
  });

  it('falls back to the matcher-only proposal on a connection error (#1077)', async () => {
    anthropicCreateSpy.mockRejectedValueOnce(
      new Anthropic.APIConnectionError({message: 'Connection reset'}),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.source).toBe('matcher-only');
  });

  it('treats a max_tokens stop as truncation and falls back (#1077)', async () => {
    anthropicCreateSpy.mockResolvedValueOnce({
      id: 'msg-test',
      type: 'message',
      role: 'assistant',
      content: [{type: 'text', text: '{"links": [{"instructionId": "st'}],
      model: 'claude-haiku-4-5',
      stop_reason: 'max_tokens',
      stop_sequence: null,
      usage: {input_tokens: 10, output_tokens: 8192},
    } as unknown as Parameters<typeof anthropicCreateSpy.mockResolvedValueOnce>[0]);
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.source).toBe('matcher-only');
    expect(proposal.notice).toBe(MATCHER_ONLY_LINKING_NOTICE);
  });

  it('falls back when Claude returns a non-text block (#1077)', async () => {
    anthropicCreateSpy.mockResolvedValueOnce({
      id: 'msg-test',
      type: 'message',
      role: 'assistant',
      content: [{type: 'tool_use', id: 't-1', name: 'x', input: {}}],
      model: 'claude-haiku-4-5',
      stop_reason: 'tool_use',
      stop_sequence: null,
      usage: {input_tokens: 10, output_tokens: 10},
    } as unknown as Parameters<typeof anthropicCreateSpy.mockResolvedValueOnce>[0]);
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.source).toBe('matcher-only');
  });

  it('rethrows non-AI failures instead of masking them as a fallback (#1077)', async () => {
    anthropicCreateSpy.mockRejectedValueOnce(new Error('database exploded'));
    await expect(
      linkIngredientsWithAi(ingredients, instructions),
    ).rejects.toThrow('database exploded');
  });
});

describe('rewordedSteps (#1081 final tranche)', () => {
  const seed = new Map<string, string[]>([
    ['step-1', ['ing-onion', 'ing-garlic']],
    ['step-2', []],
    ['step-3', []],
  ]);
  const collectives = [
    {
      instructionId: 'step-2',
      term: 'vegetables',
      ingredientIds: ['ing-onion', 'ing-carrot'],
    },
  ];
  const aiLinks = [
    {instructionId: 'step-2', ingredientIds: ['ing-carrot', 'ing-onion']},
  ];

  it('keeps only rewordings tied to a resolved collective that change the text', () => {
    const proposal = mergeAiIngredientLinks(
      ingredients,
      instructions,
      seed,
      aiLinks,
      collectives,
      [
        // Valid: step 2 resolved a collective and the text differs.
        {
          instructionId: 'step-2',
          text: 'Add the onion and carrots and simmer.',
        },
        // Step 1 has no resolved collective: dropped.
        {instructionId: 'step-1', text: 'Chop the onion and garlic finely.'},
        // Unknown step: dropped.
        {instructionId: 'step-ghost', text: 'Add everything.'},
      ],
    );
    expect(proposal.rewordedSteps).toEqual([
      {instructionId: 'step-2', text: 'Add the onion and carrots and simmer.'},
    ]);
  });

  it('drops blank and verbatim rewordings', () => {
    const proposal = mergeAiIngredientLinks(
      ingredients,
      instructions,
      seed,
      aiLinks,
      collectives,
      [
        {instructionId: 'step-2', text: '   '},
        {instructionId: 'step-2', text: 'Add the vegetables and simmer.'},
      ],
    );
    expect(proposal.rewordedSteps).toEqual([]);
  });

  it('returns rewordings from the Claude response in the same call', async () => {
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion', 'ing-garlic']},
          {
            instructionId: 'step-2',
            ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
          },
          {instructionId: 'step-3', ingredientIds: []},
        ],
        resolvedCollectives: [
          {
            instructionId: 'step-2',
            term: 'vegetables',
            ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
          },
        ],
        rewordedSteps: [
          {
            instructionId: 'step-2',
            text: 'Add the onion, garlic, and carrots and simmer.',
          },
        ],
      }),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.rewordedSteps).toEqual([
      {
        instructionId: 'step-2',
        text: 'Add the onion, garlic, and carrots and simmer.',
      },
    ]);
  });

  it('never returns rewordings for original-provenance recipes', async () => {
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion', 'ing-garlic']},
          {
            instructionId: 'step-2',
            ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
          },
          {instructionId: 'step-3', ingredientIds: []},
        ],
        resolvedCollectives: [
          {
            instructionId: 'step-2',
            term: 'vegetables',
            ingredientIds: ['ing-onion', 'ing-garlic', 'ing-carrot'],
          },
        ],
        rewordedSteps: [
          {
            instructionId: 'step-2',
            text: 'Add the onion, garlic, and carrots and simmer.',
          },
        ],
      }),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions, {
      provenanceSource: 'original',
    });
    // Linking and collective resolution still apply; only rewording is barred.
    expect(proposal.resolvedCollectives).toHaveLength(1);
    expect(proposal.rewordedSteps).toEqual([]);
  });

  it('matcher-only fallback returns no rewordings', async () => {
    anthropicCreateSpy.mockRejectedValueOnce(
      new Anthropic.APIError(529, undefined, 'Overloaded', undefined),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions);
    expect(proposal.source).toBe('matcher-only');
    expect(proposal.rewordedSteps).toEqual([]);
  });
});

describe('linkIngredientsWithAi repair pass (#1083)', () => {
  const repairIngredients = [
    {id: 'ing-onion', name: 'yellow onion'},
    {id: 'ing-tomato', name: 'tomatoes'},
  ];
  const repairInstructions = [
    {id: 'step-1', body: 'Chop the onion.'},
    {id: 'step-2', body: 'Stir in the garlic and pour the sauce over.'},
  ];

  it('reparses first: recovered data wins and linking runs on the completed recipe', async () => {
    // Only ONE AI call is armed — the linking call. If repair had
    // fallen through to AI completion it would consume it and the
    // linking parse would fail.
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion']},
          {instructionId: 'step-2', ingredientIds: ['repair-1']},
        ],
      }),
    );
    let counter = 0;
    const proposal = await linkIngredientsWithAi(
      repairIngredients,
      repairInstructions,
      {
        repairSignals: [{kind: 'missing-ingredient', ingredientName: 'garlic'}],
        reparseSource: async () => ({
          ingredients: ['yellow onion', 'tomatoes', 'garlic'],
          instructions: ['Chop the onion.', 'Stir in the garlic.'],
        }),
        makeRepairId: () => `repair-${++counter}`,
      },
    );
    expect(proposal.repairs).toEqual({
      addedIngredients: [{id: 'repair-1', name: 'garlic', aiAdded: false}],
      addedSteps: [],
      source: 'reparse',
    });
    expect(proposal.repairFailed).toBeUndefined();
    expect(proposal.links[1]).toEqual({
      instructionId: 'step-2',
      ingredientIds: ['repair-1'],
    });
    expect(anthropicCreateSpy).toHaveBeenCalledTimes(1);
  });

  it('AI completion second: a missing step is proposed, flagged AI-added, and linked', async () => {
    nockAnthropicMessage(
      JSON.stringify({
        addedIngredients: [],
        addedSteps: [
          {body: 'Simmer the onion into a sauce.', afterInstructionId: 'step-1'},
        ],
      }),
    );
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion']},
          {instructionId: 'repair-1', ingredientIds: ['ing-onion']},
          {instructionId: 'step-2', ingredientIds: []},
        ],
      }),
    );
    let counter = 0;
    const proposal = await linkIngredientsWithAi(
      repairIngredients,
      repairInstructions,
      {
        repairSignals: [{kind: 'missing-step', preparationTerm: 'sauce'}],
        reparseSource: async () => null,
        makeRepairId: () => `repair-${++counter}`,
      },
    );
    expect(proposal.repairs?.source).toBe('ai');
    expect(proposal.repairs?.addedSteps).toEqual([
      {
        id: 'repair-1',
        body: 'Simmer the onion into a sauce.',
        afterInstructionId: 'step-1',
        aiAdded: true,
      },
    ]);
    // Ordering: the repaired step is part of the linked recipe.
    expect(proposal.links.map(link => link.instructionId)).toContain('repair-1');
    expect(anthropicCreateSpy).toHaveBeenCalledTimes(2);
  });

  it('repair failure on a missing ingredient disables linking (#1075)', async () => {
    nockAnthropicMessage(
      JSON.stringify({addedIngredients: [], addedSteps: []}),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions, {
      repairSignals: [{kind: 'missing-ingredient', ingredientName: 'saffron'}],
    });
    expect(proposal.repairFailed).toBe(true);
    expect(proposal.links).toEqual([]);
    expect(proposal.notice).toBe(REPAIR_FAILED_NOTICE);
    // No linking call was made after the failed repair.
    expect(anthropicCreateSpy).toHaveBeenCalledTimes(1);
  });
});

describe('linkIngredientsWithAi repair response edges (#1285)', () => {
  const repairIngredients = [
    {id: 'ing-onion', name: 'yellow onion'},
    {id: 'ing-tomato', name: 'tomatoes'},
  ];
  const repairInstructions = [
    {id: 'step-1', body: 'Chop the onion.'},
    {id: 'step-2', body: 'Stir in the garlic and pour the sauce over.'},
  ];

  it('treats a non-text repair response as a failed repair', async () => {
    anthropicCreateSpy.mockResolvedValueOnce({
      content: [{type: 'tool_use', id: 'tool-1', name: 'x', input: {}}],
      stop_reason: 'tool_use',
    } as unknown as Parameters<typeof anthropicCreateSpy.mockResolvedValueOnce>[0]);
    const proposal = await linkIngredientsWithAi(
      repairIngredients,
      repairInstructions,
      {
        repairSignals: [
          {kind: 'missing-ingredient', ingredientName: 'saffron'},
        ],
      },
    );
    expect(proposal.repairFailed).toBe(true);
    expect(proposal.links).toEqual([]);
    expect(anthropicCreateSpy).toHaveBeenCalledTimes(1);
  });

  it('treats a max_tokens repair response as a failed repair', async () => {
    anthropicCreateSpy.mockResolvedValueOnce({
      content: [{type: 'text', text: '{"addedIngredients": []}'}],
      stop_reason: 'max_tokens',
    } as unknown as Parameters<typeof anthropicCreateSpy.mockResolvedValueOnce>[0]);
    const proposal = await linkIngredientsWithAi(
      repairIngredients,
      repairInstructions,
      {
        repairSignals: [
          {kind: 'missing-ingredient', ingredientName: 'saffron'},
        ],
      },
    );
    expect(proposal.repairFailed).toBe(true);
    expect(proposal.links).toEqual([]);
    expect(anthropicCreateSpy).toHaveBeenCalledTimes(1);
  });

  it('AI completion after a reparse does not duplicate the reparsed additions', async () => {
    // Reparse recovers garlic; AI completion adds saffron for the
    // remaining signal. The validate pass receives the reparsed
    // additions in its existing-ingredients list.
    nockAnthropicMessage(
      JSON.stringify({
        addedIngredients: [{name: 'saffron', quantityText: '1 pinch'}],
        addedSteps: [],
      }),
    );
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion']},
          {instructionId: 'step-2', ingredientIds: ['repair-1', 'repair-2']},
        ],
      }),
    );
    let counter = 0;
    const proposal = await linkIngredientsWithAi(
      repairIngredients,
      repairInstructions,
      {
        repairSignals: [
          {kind: 'missing-ingredient', ingredientName: 'garlic'},
          {kind: 'missing-ingredient', ingredientName: 'saffron'},
        ],
        reparseSource: async () => ({
          ingredients: ['yellow onion', 'tomatoes', 'garlic'],
          instructions: ['Chop the onion.', 'Stir in the garlic.'],
        }),
        makeRepairId: () => `repair-${++counter}`,
      },
    );
    expect(proposal.repairFailed).toBeUndefined();
    expect(proposal.repairs?.addedIngredients).toHaveLength(2);
    expect(proposal.repairs?.addedIngredients[0]).toMatchObject({
      id: 'repair-1',
      name: 'garlic',
      aiAdded: false,
    });
    expect(proposal.repairs?.addedIngredients[1]).toMatchObject({
      id: 'repair-2',
      name: 'saffron',
      aiAdded: true,
    });
    expect(anthropicCreateSpy).toHaveBeenCalledTimes(2);
  });
});

describe('linkIngredientsWithAi / mergeAiIngredientLinks tranche 9 branches (#1285)', () => {
  it('orders collective members that came from a ghost seed id as position 0', () => {
    const seed = new Map<string, string[]>([
      ['step-1', ['ing-ghost-seed', 'ing-garlic']],
      ['step-2', ['ing-garlic', 'ing-ghost-seed']],
      ['step-3', []],
    ]);
    const proposal = mergeAiIngredientLinks(ingredients, instructions, seed, [], [
      {
        instructionId: 'step-1',
        term: 'the aromatics',
        ingredientIds: ['ing-ghost-seed', 'ing-garlic'],
      },
      {
        instructionId: 'step-2',
        term: 'the aromatics',
        ingredientIds: ['ing-garlic', 'ing-ghost-seed'],
      },
    ]);
    expect(proposal.resolvedCollectives).toHaveLength(2);
    expect(proposal.resolvedCollectives[0]?.ingredientIds).toContain(
      'ing-ghost-seed',
    );
  });

  it('flags repairFailed on a successful pass when a missing step could not be repaired', async () => {
    nockAnthropicMessage(
      JSON.stringify({addedIngredients: [], addedSteps: []}),
    );
    nockAnthropicMessage(
      JSON.stringify({
        links: [
          {instructionId: 'step-1', ingredientIds: ['ing-onion']},
          {instructionId: 'step-2', ingredientIds: []},
          {instructionId: 'step-3', ingredientIds: []},
        ],
      }),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions, {
      repairSignals: [{kind: 'missing-step', preparationTerm: 'sauce'}],
    });
    expect(proposal.source).toBe('ai');
    expect(proposal.repairFailed).toBe(true);
  });

  it('flags repairFailed on the matcher-only fallback when a missing step could not be repaired', async () => {
    nockAnthropicMessage(
      JSON.stringify({addedIngredients: [], addedSteps: []}),
    );
    anthropicCreateSpy.mockRejectedValueOnce(
      new Anthropic.APIError(529, undefined, 'Overloaded', undefined),
    );
    const proposal = await linkIngredientsWithAi(ingredients, instructions, {
      repairSignals: [{kind: 'missing-step', preparationTerm: 'sauce'}],
    });
    expect(proposal.source).toBe('matcher-only');
    expect(proposal.repairFailed).toBe(true);
  });
});
