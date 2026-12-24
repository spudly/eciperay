import {jest} from '@jest/globals';

/**
 * Coverage for the admin data-quality action handlers (#1285
 * tranche 2): generate-image outcome mapping, provenance setting,
 * make-public gates, and the link-ingredients pass (plain link
 * persistence, matcher-only and expanded outcomes, and the
 * new-version path for rewordings/repairs). Collaborators are
 * mocked at the module boundary; the query function records calls.
 */

const mockLoadContext = jest.fn<() => Promise<unknown>>();
const mockIsNeverLinked = jest.fn<() => boolean>();
const mockAutoGenerate = jest.fn<() => Promise<string>>();
const mockLink = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const mockSaveNewVersion = jest.fn<
  (...args: unknown[]) => Promise<{versionId: string}>
>();
const mockReparse = jest.fn<() => Promise<unknown>>();

jest.unstable_mockModule('./shared.js', () => ({
  loadAdminRecipeContext: mockLoadContext,
  isNeverLinked: mockIsNeverLinked,
}));
jest.unstable_mockModule('../../lib/autoGenerateRecipeImage.js', () => ({
  autoGenerateRecipeImage: mockAutoGenerate,
  autoImageContextFromDetail: (detail: unknown) => detail,
}));
jest.unstable_mockModule('../../lib/linkIngredientsWithAi.js', () => ({
  linkIngredientsWithAi: mockLink,
}));
jest.unstable_mockModule('../../lib/saveRecipeFromInput.js', () => ({
  saveRecipeContentAsNewVersion: mockSaveNewVersion,
}));
jest.unstable_mockModule('../../lib/reparseRecipeSource.js', () => ({
  reparseRecipeSource: mockReparse,
}));

const {
  adminGenerateImage,
  adminMakePublic,
  adminRunLinking,
  adminSetProvenance,
} = await import('./actions.js');

const RECIPE_ID = '33333333-3333-4333-8333-333333333333';

const makeDetail = (overrides: Record<string, unknown> = {}) => ({
  id: RECIPE_ID,
  versionId: 'version-1',
  title: 'Pasta',
  description: null,
  servings: 2,
  yieldText: null,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  imageUrl: null,
  sourceUrl: null,
  visibility: 'private',
  provenance: {source: 'original', detail: null},
  tips: [],
  tags: [],
  ingredients: [
    {
      id: 'ing-pasta',
      kind: 'ingredient',
      sortOrder: 0,
      name: 'pasta',
      quantity: null,
      unit: null,
      notes: null,
      isOptional: false,
    },
    {
      id: 'ing-tomato',
      kind: 'ingredient',
      sortOrder: 1,
      name: 'tomatoes',
      quantity: null,
      unit: null,
      notes: null,
      isOptional: false,
    },
  ],
  instructions: [
    {
      id: 'step-1',
      kind: 'step',
      stepNumber: 1,
      title: null,
      body: 'Boil the pasta.',
      ingredientReferences: [],
    },
    {
      id: 'step-2',
      kind: 'step',
      stepNumber: 2,
      title: null,
      body: 'Add the tomatoes.',
      ingredientReferences: [],
    },
  ],
  ...overrides,
});

const makeContext = (overrides: Record<string, unknown> = {}) => ({
  detail: makeDetail(),
  ownerId: 'owner-1',
  ownerEmail: 'owner@example.com',
  ownerSupabaseUid: 'owner-supabase',
  ownerIsInternalTest: false,
  ...overrides,
});

const makeRes = () => {
  const res = {
    status: jest.fn<() => unknown>(),
    json: jest.fn<() => unknown>(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

const makeReq = (recipeId: string, body?: unknown) =>
  ({params: {recipeId}, body}) as never;

const makeQueryFn = () =>
  jest
    .fn<() => Promise<{rows: unknown[]}>>()
    .mockResolvedValue({rows: []}) as never;

const plainProposal = {
  links: [{instructionId: 'step-1', ingredientIds: ['ing-pasta']}],
  resolvedCollectives: [],
  rewordedSteps: [],
  source: 'ai',
};

beforeEach(() => {
  mockIsNeverLinked.mockReturnValue(true);
  mockSaveNewVersion.mockResolvedValue({versionId: 'version-2'});
});

describe('adminGenerateImage (#1285)', () => {
  it('404s on a non-uuid recipe id and on a missing recipe', async () => {
    const res = makeRes();
    await adminGenerateImage(makeReq('nope'), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(404);
    mockLoadContext.mockResolvedValue(null);
    const res2 = makeRes();
    await adminGenerateImage(makeReq(RECIPE_ID), res2 as never, makeQueryFn());
    expect(res2.status).toHaveBeenCalledWith(404);
  });

  it('skips a recipe that already has an image', async () => {
    mockLoadContext.mockResolvedValue(
      makeContext({detail: makeDetail({imageUrl: 'https://img.example/x.png'})}),
    );
    const res = makeRes();
    await adminGenerateImage(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.json).toHaveBeenCalledWith({
      recipeId: RECIPE_ID,
      outcome: 'skipped-has-image',
    });
    expect(mockAutoGenerate).not.toHaveBeenCalled();
  });

  it('returns the attached outcome as success', async () => {
    mockLoadContext.mockResolvedValue(makeContext());
    mockAutoGenerate.mockResolvedValue('attached');
    const res = makeRes();
    await adminGenerateImage(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.json).toHaveBeenCalledWith({recipeId: RECIPE_ID, outcome: 'attached'});
  });

  it.each([
    ['failed', 502],
    ['skipped-quota-exhausted', 429],
    ['skipped-already-attempted', 409],
    ['skipped-image-raced', 409],
    ['some-future-outcome', 502],
  ])('maps outcome %s to status %i', async (outcome, status) => {
    mockLoadContext.mockResolvedValue(makeContext());
    mockAutoGenerate.mockResolvedValue(outcome);
    const res = makeRes();
    await adminGenerateImage(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({outcome}),
    );
  });
});

describe('adminMakePublic (#1285)', () => {
  it('404s on a non-uuid recipe id and on a missing recipe', async () => {
    const res = makeRes();
    await adminMakePublic(makeReq('nope'), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(404);
    mockLoadContext.mockResolvedValue(null);
    const res2 = makeRes();
    await adminMakePublic(makeReq(RECIPE_ID), res2 as never, makeQueryFn());
    expect(res2.status).toHaveBeenCalledWith(404);
  });

  it('refuses an internal test owner with 403', async () => {
    mockLoadContext.mockResolvedValue(makeContext({ownerIsInternalTest: true}));
    const res = makeRes();
    await adminMakePublic(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('reports already-public without writing', async () => {
    mockLoadContext.mockResolvedValue(
      makeContext({detail: makeDetail({visibility: 'public'})}),
    );
    const queryFn = makeQueryFn();
    const res = makeRes();
    await adminMakePublic(makeReq(RECIPE_ID), res as never, queryFn);
    expect(res.json).toHaveBeenCalledWith({
      recipeId: RECIPE_ID,
      outcome: 'already-public',
    });
    expect(queryFn).not.toHaveBeenCalled();
  });

  it('requires provenance before making public', async () => {
    mockLoadContext.mockResolvedValue(
      makeContext({detail: makeDetail({provenance: null})}),
    );
    const res = makeRes();
    await adminMakePublic(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('makes the recipe public', async () => {
    mockLoadContext.mockResolvedValue(makeContext());
    const queryFn = makeQueryFn();
    const res = makeRes();
    await adminMakePublic(makeReq(RECIPE_ID), res as never, queryFn);
    expect(queryFn).toHaveBeenCalledWith(expect.stringContaining('visibility'), [
      RECIPE_ID,
    ]);
    expect(res.json).toHaveBeenCalledWith({
      recipeId: RECIPE_ID,
      outcome: 'made-public',
    });
  });
});

describe('adminSetProvenance (#1285)', () => {
  it('rejects an invalid body before loading the recipe', async () => {
    const res = makeRes();
    await adminSetProvenance(
      makeReq(RECIPE_ID, {source: 'bogus', detail: null}),
      res as never,
      makeQueryFn(),
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockLoadContext).not.toHaveBeenCalled();
  });

  it('404s on a non-uuid recipe id and on a missing recipe', async () => {
    const body = {source: 'other', detail: 'a cookbook'};
    const res = makeRes();
    await adminSetProvenance(makeReq('nope', body), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(404);
    mockLoadContext.mockResolvedValue(null);
    const res2 = makeRes();
    await adminSetProvenance(makeReq(RECIPE_ID, body), res2 as never, makeQueryFn());
    expect(res2.status).toHaveBeenCalledWith(404);
  });

  it('400s when a website provenance detail is not a URL', async () => {
    mockLoadContext.mockResolvedValue(makeContext());
    const res = makeRes();
    await adminSetProvenance(
      makeReq(RECIPE_ID, {source: 'import_url', detail: 'not a url'}),
      res as never,
      makeQueryFn(),
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Provenance detail for a website source must be a valid URL',
    });
  });

  it('persists the resolved provenance', async () => {
    mockLoadContext.mockResolvedValue(makeContext());
    const queryFn = makeQueryFn();
    const res = makeRes();
    await adminSetProvenance(
      makeReq(RECIPE_ID, {source: 'other', detail: '  Grandma’s book  '}),
      res as never,
      queryFn,
    );
    expect(queryFn).toHaveBeenCalledWith(expect.stringContaining('provenance'), [
      RECIPE_ID,
      'other',
      'Grandma’s book',
    ]);
    expect(res.json).toHaveBeenCalledWith({
      recipeId: RECIPE_ID,
      outcome: 'provenance-set',
    });
  });
});

describe('adminRunLinking (#1285)', () => {
  it('404s on a non-uuid recipe id and on a missing recipe', async () => {
    const res = makeRes();
    await adminRunLinking(makeReq('nope'), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(404);
    mockLoadContext.mockResolvedValue(null);
    const res2 = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res2 as never, makeQueryFn());
    expect(res2.status).toHaveBeenCalledWith(404);
  });

  it('persists merged links and reports the linked outcome', async () => {
    mockLoadContext.mockResolvedValue(
      makeContext({
        detail: makeDetail({
          instructions: [
            {
              id: 'step-1',
              kind: 'step',
              stepNumber: 1,
              title: null,
              body: 'Boil the pasta.',
              ingredientReferences: ['ing-tomato'],
            },
            {
              id: 'step-2',
              kind: 'step',
              stepNumber: 2,
              title: null,
              body: 'Add the tomatoes.',
              ingredientReferences: [],
            },
          ],
        }),
      }),
    );
    mockLink.mockResolvedValue({
      ...plainProposal,
      links: [
        {instructionId: 'step-1', ingredientIds: ['ing-tomato', 'ing-pasta']},
        {instructionId: 'step-ghost', ingredientIds: ['ing-pasta']},
      ],
      resolvedCollectives: [
        {
          term: 'the pasta and tomatoes',
          instructionId: 'step-1',
          ingredientIds: ['ing-pasta', 'ing-tomato'],
        },
        {term: 'ghost', instructionId: 'step-ghost', ingredientIds: ['ing-pasta', 'ing-tomato']},
        {term: 'single', instructionId: 'step-2', ingredientIds: ['ing-pasta']},
      ],
    });
    const queryFn = makeQueryFn();
    const res = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res as never, queryFn);
    // The ghost link has no stored row and is skipped; the real link
    // is union-merged with the stored references.
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(queryFn).toHaveBeenCalledWith(expect.stringContaining('update instructions'), [
      'step-1',
      JSON.stringify(['ing-tomato', 'ing-pasta']),
      'version-1',
    ]);
    expect(res.json).toHaveBeenCalledWith({
      recipeId: RECIPE_ID,
      outcome: 'linked',
      resolvedCollectives: [
        {term: 'the pasta and tomatoes', stepNumber: 1, ingredientNames: ['pasta', 'tomatoes']},
      ],
      rewordedSteps: [],
    });
  });

  it('reports expanded-links for a recipe that already carried links', async () => {
    mockLoadContext.mockResolvedValue(makeContext());
    mockIsNeverLinked.mockReturnValue(false);
    mockLink.mockResolvedValue(plainProposal);
    const res = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({outcome: 'expanded-links'}),
    );
  });

  it('reports the matcher-only outcome with its notice', async () => {
    mockLoadContext.mockResolvedValue(makeContext());
    mockLink.mockResolvedValue({
      ...plainProposal,
      source: 'matcher-only',
      notice: 'AI unavailable; deterministic matches only',
    });
    const res = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'linked-matcher-only',
        notice: 'AI unavailable; deterministic matches only',
      }),
    );
  });

  it('applies rewordings through a new version (201)', async () => {
    mockLoadContext.mockResolvedValue(makeContext());
    mockLink.mockResolvedValue({
      ...plainProposal,
      resolvedCollectives: [
        {
          term: 'the pasta and tomatoes',
          instructionId: 'step-1',
          ingredientIds: ['ing-pasta', 'ing-tomato'],
        },
        {term: 'ghost', instructionId: 'step-ghost', ingredientIds: ['ing-pasta', 'ing-tomato']},
      ],
      rewordedSteps: [
        {instructionId: 'step-1', text: 'Boil the pasta and tomatoes.'},
        {instructionId: 'step-ghost', text: 'Ghost step.'},
      ],
    });
    const res = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(mockSaveNewVersion).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'linked-and-reworded',
        versionId: 'version-2',
        rewordedSteps: [{stepNumber: 1, text: 'Boil the pasta and tomatoes.'}],
        resolvedCollectives: [
          {term: 'the pasta and tomatoes', stepNumber: 1, ingredientNames: ['pasta', 'tomatoes']},
        ],
      }),
    );
  });

  it('applies repairs through a new version, inserting steps after their anchor', async () => {
    const detail = makeDetail({
      provenance: {source: 'import_url', detail: 'https://example.com/recipe'},
      sourceUrl: 'https://example.com/recipe',
      instructions: [
        {
          id: 'step-1',
          kind: 'step',
          stepNumber: 1,
          title: null,
          body: 'Pour the sauce over the pasta.',
          ingredientReferences: [],
        },
      ],
      ingredients: [
        {
          id: 'ing-pasta',
          kind: 'ingredient',
          sortOrder: 0,
          name: 'pasta',
          quantity: null,
          unit: null,
          notes: null,
          isOptional: false,
        },
      ],
    });
    mockLoadContext.mockResolvedValue(makeContext({detail}));
    mockLink.mockResolvedValue({
      ...plainProposal,
      links: [{instructionId: 'repair-step-1', ingredientIds: ['ing-pasta']}],
      repairs: {
        addedIngredients: [
          {id: 'repair-ing-1', name: 'garlic', quantityText: '3 cloves', aiAdded: true},
          {id: 'repair-ing-2', name: 'bay leaf', quantityText: 'a few', aiAdded: true},
        ],
        addedSteps: [
          {id: 'repair-step-1', body: 'Make the sauce with the pasta water.', afterInstructionId: 'step-1', aiAdded: true},
          {id: 'repair-step-2', body: 'Serve the pasta.', aiAdded: true},
        ],
        source: 'ai',
      },
    });
    const res = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({outcome: 'linked-and-repaired'}),
    );
    const saveArgs = mockSaveNewVersion.mock.calls[0]?.[0] as unknown as {
      input: {
        ingredients: {name: string}[];
        instructions: {body: string; stepNumber: number}[];
      };
    };
    expect(saveArgs.input.ingredients.map(i => i.name)).toEqual(['pasta', 'garlic', 'bay leaf']);
    // #1386: the repair's quantityText is parsed into quantity/unit,
    // so the repaired ingredient is countable by the coverage
    // resolution instead of landing quantity-less in notes.
    const garlic = saveArgs.input.ingredients.find(i => i.name === 'garlic') as
      | {quantity?: number | null; unit?: string | null}
      | undefined;
    expect(garlic?.quantity).toBe(3);
    expect(garlic?.unit).toBe('cloves');
    // An unparseable quantityText stays in notes (quantity-less),
    // where the coverage resolution's garnish tier can still read it.
    const bayLeaf = saveArgs.input.ingredients.find(i => i.name === 'bay leaf') as
      | {quantity?: number | null; notes?: string | null}
      | undefined;
    expect(bayLeaf?.quantity).toBeNull();
    expect(bayLeaf?.notes).toBe('a few');
    expect(saveArgs.input.instructions.map(i => i.body)).toEqual([
      'Pour the sauce over the pasta.',
      'Make the sauce with the pasta water.',
      'Serve the pasta.',
    ]);
    expect(saveArgs.input.instructions.map(i => i.stepNumber)).toEqual([1, 2, 3]);
    // Repair signals exist (a sauce step with no making step), so the
    // linking pass receives the reparse callback for the source URL.
    const linkOptions = mockLink.mock.calls[0]?.[2] as unknown as {
      reparseSource?: unknown;
    };
    expect(typeof linkOptions.reparseSource).toBe('function');
  });

  it('falls back to the recipe sourceUrl for the reparse callback when provenance is not a URL import (#1285 tranche 9)', async () => {
    const detail = makeDetail({
      provenance: {source: 'import_text', detail: null},
      sourceUrl: 'https://example.com/pasted-recipe',
      instructions: [
        {
          id: 'step-1',
          kind: 'step',
          stepNumber: 1,
          title: null,
          body: 'Pour the sauce over the pasta.',
          ingredientReferences: [],
        },
      ],
      ingredients: [
        {
          id: 'ing-pasta',
          kind: 'ingredient',
          sortOrder: 0,
          name: 'pasta',
          quantity: null,
          unit: null,
          notes: null,
          isOptional: false,
        },
      ],
    });
    mockLoadContext.mockResolvedValue(makeContext({detail}));
    mockLink.mockResolvedValue(plainProposal);
    mockReparse.mockResolvedValue(null);
    const res = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res as never, makeQueryFn());
    const linkOptions = mockLink.mock.calls[0]?.[2] as unknown as {
      reparseSource?: () => Promise<unknown>;
    };
    expect(typeof linkOptions.reparseSource).toBe('function');
    // The callback reparses the recipe's own sourceUrl — the
    // provenance detail was not a URL, so it cannot be the target.
    await linkOptions.reparseSource?.();
    expect(mockReparse).toHaveBeenCalledWith(
      'https://example.com/pasted-recipe',
    );
  });
});

describe('adminRunLinking sparse stored detail (#1285 tranche 9)', () => {
  it('runs the pass when provenance, tips, and instruction references are absent', async () => {
    mockLoadContext.mockResolvedValue(
      makeContext({
        detail: makeDetail({
          provenance: undefined,
          tips: undefined,
          sourceUrl: 'https://example.com/pasta',
          instructions: [
            {
              id: 'step-1',
              kind: 'step',
              stepNumber: 1,
              title: null,
              body: 'Boil the pasta.',
            },
            {
              id: 'step-2',
              kind: 'step',
              stepNumber: 2,
              title: null,
              body: 'Add the tomatoes.',
            },
          ],
        }),
      }),
    );
    mockLink.mockResolvedValue({
      links: [
        {instructionId: 'step-2', ingredientIds: ['ing-tomato']},
        {instructionId: 'step-ghost', ingredientIds: ['ing-pasta']},
      ],
      resolvedCollectives: [],
      source: 'ai',
      repairs: {
        addedIngredients: [{id: 'repair-1', name: 'garlic', aiAdded: true}],
        addedSteps: [],
        source: 'ai',
      },
    });
    const res = makeRes();
    await adminRunLinking(makeReq(RECIPE_ID), res as never, makeQueryFn());
    expect(mockSaveNewVersion).toHaveBeenCalledTimes(1);
    const savedInput = mockSaveNewVersion.mock.calls[0]?.[0] as {
      input: {
        tips: unknown;
        ingredients: {notes: unknown}[];
        instructions: {ingredientReferences: unknown}[];
      };
    };
    expect(savedInput.input.tips).toEqual([]);
    expect(savedInput.input.ingredients.at(-1)?.notes).toBeNull();
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

