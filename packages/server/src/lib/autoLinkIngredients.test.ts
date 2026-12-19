import {jest} from '@jest/globals';

import type {IngredientInput, InstructionInput} from '@eciperay/types';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';
import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';

import type {IngredientLinkProposal} from './linkIngredientsWithAi.js';

// #1078: the import-time AI pass is stubbed behind a mutable factory so
// these tests exercise the auto-linking orchestration (persist on
// success, swallow on failure) without a model call.
const mockLinkIngredientsWithAi =
  jest.fn<
    (
      ingredients: {id: string; name: string}[],
      instructions: {id: string; body: string}[],
    ) => Promise<IngredientLinkProposal>
  >();

jest.unstable_mockModule('./linkIngredientsWithAi.js', () => ({
  linkIngredientsWithAi: (
    ...args: Parameters<typeof mockLinkIngredientsWithAi>
  ) => mockLinkIngredientsWithAi(...args),
}));

const {
  applyAiIngredientLinkProposal,
  applyImportAiIngredientLinks,
  isImportCreatedVia,
  withDeterministicIngredientLinks,
} = await import('./autoLinkIngredients.js');

beforeEach(() => {
  mockLinkIngredientsWithAi.mockReset();
});

describe('withDeterministicIngredientLinks (#1078)', () => {
  test('links ingredients the instruction text mentions, assigning IDs first', () => {
    const ingredients: IngredientInput[] = [
      {sortOrder: 0, name: 'Flour', quantity: 2, unit: 'cups', notes: null, isOptional: false},
      {sortOrder: 1, name: 'Sugar', quantity: 1, unit: 'cup', notes: null, isOptional: false},
    ];
    const instructions: InstructionInput[] = [
      {stepNumber: 1, body: 'Whisk the flour and sugar together.'},
      {stepNumber: 2, body: 'Preheat the oven.'},
    ];
    const result = withDeterministicIngredientLinks({
      ingredients,
      instructions,
    });
    const [flour, sugar] = result.ingredients;
    expect(flour?.id).toEqual(expect.any(String));
    expect(sugar?.id).toEqual(expect.any(String));
    expect(result.instructions[0]?.ingredientReferences).toEqual([
      flour?.id,
      sugar?.id,
    ]);
    expect(result.instructions[1]?.ingredientReferences).toEqual([]);
  });

  test('preserves caller-supplied IDs and unions with existing references', () => {
    const ingredients: IngredientInput[] = [
      {id: 'ing-flour', sortOrder: 0, name: 'Flour', quantity: 2, unit: 'cups', notes: null, isOptional: false},
      {id: 'ing-butter', sortOrder: 1, name: 'Butter', quantity: 1, unit: 'stick', notes: null, isOptional: false},
    ];
    const instructions: InstructionInput[] = [
      {
        stepNumber: 1,
        body: 'Melt the butter.',
        // The author already linked flour by hand; the matcher adds butter.
        ingredientReferences: ['ing-flour'],
      },
    ];
    const result = withDeterministicIngredientLinks({
      ingredients,
      instructions,
    });
    expect(result.ingredients.map(i => i.id)).toEqual(['ing-flour', 'ing-butter']);
    expect(result.instructions[0]?.ingredientReferences).toEqual([
      'ing-flour',
      'ing-butter',
    ]);
  });

  test('does not mutate the input and leaves heading rows unlinked', () => {
    const input: {
      ingredients: IngredientInput[];
      instructions: InstructionInput[];
    } = {
      ingredients: [
        {sortOrder: 0, name: 'Flour', quantity: 2, unit: 'cups', notes: null, isOptional: false},
      ],
      instructions: [
        {stepNumber: 1, kind: 'heading' as const, body: 'Flour'},
        {stepNumber: 2, body: 'Add the flour.'},
      ],
    };
    const result = withDeterministicIngredientLinks(input);
    expect(input.ingredients[0]?.id).toBeUndefined();
    expect(result.instructions[0]?.ingredientReferences).toBeUndefined();
    expect(result.instructions[1]?.ingredientReferences).toEqual([
      result.ingredients[0]?.id,
    ]);
  });
});

describe('isImportCreatedVia (#1078)', () => {
  test('covers the importers and excludes manual/AI/tweak saves', () => {
    for (const via of ['import_url', 'import_image', 'import_text', 'import_bulk'] as const) {
      expect(isImportCreatedVia(via)).toBe(true);
    }
    for (const via of ['manual', 'ai', 'tweak_ai', 'tweak_manual', 'import_review'] as const) {
      expect(isImportCreatedVia(via)).toBe(false);
    }
  });
});

describe('applyImportAiIngredientLinks (#1078)', () => {
  test('persists the AI proposal as stored instruction references', async () => {
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [],
      rewordedSteps: [],
      links: [{instructionId: 'instruction-uuid-1', ingredientIds: ['ingredient-uuid-1']}],
      unreferencedIngredientIds: [],
      source: 'ai',
    });
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const applied = await applyImportAiIngredientLinks(
      makeRecipeDetail(),
      mockQuery,
    );
    expect(applied).toBe(true);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('update instructions set ingredient_references'),
      ['instruction-uuid-1', JSON.stringify(['ingredient-uuid-1']), 'version-uuid-1'],
    );
  });

  test('persists a matcher-only fallback proposal the same way (#1077)', async () => {
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [],
      rewordedSteps: [],
      links: [{instructionId: 'instruction-uuid-1', ingredientIds: []}],
      unreferencedIngredientIds: ['ingredient-uuid-1'],
      source: 'matcher-only',
      notice: 'AI linking was unavailable.',
    });
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    await expect(
      applyImportAiIngredientLinks(makeRecipeDetail(), mockQuery),
    ).resolves.toBe(true);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  test('never throws when the AI pass fails outright — the import keeps its matcher links', async () => {
    mockLinkIngredientsWithAi.mockRejectedValue(new Error('boom'));
    const mockQuery = createMockQuery();
    await expect(
      applyImportAiIngredientLinks(makeRecipeDetail(), mockQuery),
    ).resolves.toBe(false);
    expect(mockQuery).not.toHaveBeenCalled();
  });
});

describe('applyAiIngredientLinkProposal (#1068 single-pass reuse)', () => {
  const proposalWith = (
    links: IngredientLinkProposal['links'],
  ): IngredientLinkProposal => ({
    resolvedCollectives: [],
    rewordedSteps: [],
    links,
    unreferencedIngredientIds: [],
    source: 'ai',
  });

  test('resolves a finalize-style index instruction ID to the saved instruction', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const applied = await applyAiIngredientLinkProposal(
      makeRecipeDetail(),
      proposalWith([
        {instructionId: '0', ingredientIds: ['ingredient-uuid-1']},
      ]),
      mockQuery,
    );
    expect(applied).toBe(true);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('update instructions set ingredient_references'),
      ['instruction-uuid-1', JSON.stringify(['ingredient-uuid-1']), 'version-uuid-1'],
    );
  });

  test('skips links whose instruction ID matches nothing saved', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const applied = await applyAiIngredientLinkProposal(
      makeRecipeDetail(),
      proposalWith([
        {instructionId: 'no-such-instruction', ingredientIds: ['ingredient-uuid-1']},
        {instructionId: '9', ingredientIds: ['ingredient-uuid-1']},
      ]),
      mockQuery,
    );
    expect(applied).toBe(true);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('never throws when persisting fails — the import keeps its matcher links', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue(new Error('db down'));
    await expect(
      applyAiIngredientLinkProposal(
        makeRecipeDetail(),
        proposalWith([
          {instructionId: 'instruction-uuid-1', ingredientIds: ['ingredient-uuid-1']},
        ]),
        mockQuery,
      ),
    ).resolves.toBe(false);
  });

  test('never throws when persisting fails with a non-Error rejection', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue('db down');
    await expect(
      applyAiIngredientLinkProposal(
        makeRecipeDetail(),
        proposalWith([
          {instructionId: 'instruction-uuid-1', ingredientIds: ['ingredient-uuid-1']},
        ]),
        mockQuery,
      ),
    ).resolves.toBe(false);
  });
});

describe('applyImportAiIngredientLinks provenance and failure shapes (#1285 tranche 8)', () => {
  test('passes a present provenance source through to the AI pass', async () => {
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [],
      rewordedSteps: [],
      links: [],
      unreferencedIngredientIds: [],
      source: 'ai',
    });
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const detail = makeRecipeDetail({
      provenance: {source: 'import_url', detail: 'https://example.com/r', author: null},
    });
    await expect(applyImportAiIngredientLinks(detail, mockQuery)).resolves.toBe(true);
    expect(mockLinkIngredientsWithAi).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      {provenanceSource: 'import_url'},
    );
  });

  test('never throws when the AI pass rejects with a non-Error value', async () => {
    mockLinkIngredientsWithAi.mockRejectedValue('ai exploded');
    const mockQuery = createMockQuery();
    await expect(
      applyImportAiIngredientLinks(makeRecipeDetail(), mockQuery),
    ).resolves.toBe(false);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('applyAiIngredientLinkProposal never throws when the persist query rejects with a non-Error value', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue('db exploded');
    await expect(
      applyAiIngredientLinkProposal(
        makeRecipeDetail(),
        {
          resolvedCollectives: [],
          rewordedSteps: [],
          links: [{instructionId: 'instruction-uuid-1', ingredientIds: ['ingredient-uuid-1']}],
          unreferencedIngredientIds: [],
          source: 'ai',
        },
        mockQuery,
      ),
    ).resolves.toBe(false);
  });
});
