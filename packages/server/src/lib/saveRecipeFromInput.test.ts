import {jest} from '@jest/globals';

import {makeRecipeInput, makeRecipeDetail} from '../test/fixtures/recipe.js';
import {makeRecipeDetailRow} from '../test/fixtures/recipeRow.js';
import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';

import type {AutoImageRecipeContext} from './autoGenerateRecipeImage.js';

// #535: saveNewRecipeFromInput schedules the auto-image trigger from the
// shared save layer — capture the scheduler behind a mutable factory
// (default: the real implementation, which is a no-op under Jest) so the
// save tests can assert scheduling without firing generation.
const actualAutoImageModule = await import('./autoGenerateRecipeImage.js');

const mockScheduleAutoGenerateRecipeImage =
  jest.fn<typeof actualAutoImageModule.scheduleAutoGenerateRecipeImage>();

jest.unstable_mockModule('./autoGenerateRecipeImage.js', () => ({
  autoGenerateRecipeImage: actualAutoImageModule.autoGenerateRecipeImage,
  autoImageContextFromDetail: actualAutoImageModule.autoImageContextFromDetail,
  scheduleAutoGenerateRecipeImage: (
    ...args: Parameters<
      typeof actualAutoImageModule.scheduleAutoGenerateRecipeImage
    >
  ) => { mockScheduleAutoGenerateRecipeImage(...args); },
}));

// #1078: import saves run one AI linking pass through the auto-link
// layer — stub the model call so save tests can assert when it runs
// (imports only) without hitting Anthropic.
const mockLinkIngredientsWithAi = jest.fn<
  (
    ingredients: {id: string; name: string}[],
    instructions: {id: string; body: string}[],
  ) => Promise<{
    links: {instructionId: string; ingredientIds: string[]}[];
    unreferencedIngredientIds: string[];
    source: 'ai' | 'matcher-only';
  }>
>();

jest.unstable_mockModule('./linkIngredientsWithAi.js', () => ({
  linkIngredientsWithAi: (
    ...args: Parameters<typeof mockLinkIngredientsWithAi>
  ) => mockLinkIngredientsWithAi(...args),
}));

const {
  RecipeNotFoundError,
  saveNewRecipeFromInput,
  saveRecipeContentAsNewVersion,
  saveRecipeFromInput,
} = await import('./saveRecipeFromInput.js');

beforeEach(() => {
  mockLinkIngredientsWithAi.mockReset();
  mockLinkIngredientsWithAi.mockResolvedValue({
    links: [],
    unreferencedIngredientIds: [],
    source: 'ai',
  });
  mockScheduleAutoGenerateRecipeImage.mockReset();
  mockScheduleAutoGenerateRecipeImage.mockImplementation(
    actualAutoImageModule.scheduleAutoGenerateRecipeImage,
  );
});

describe('saveRecipeFromInput', () => {
  test('creates a recipe and returns mapped detail', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    const result = await saveRecipeFromInput(
      {userId: 'user-uuid-1', input: makeRecipeInput()},
      mockQuery,
    );
    expect(result).toEqual(makeRecipeDetail());
  });

  test('updates an existing recipe and replaces children', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce({
        ...makeQueryResult([{id: 'version-uuid-1'}]),
        rowCount: 1,
      })
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    const result = await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput(),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    expect(result.title).toBe('Test Recipe');
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('content_revision = content_revision + 1'),
      ['recipe-uuid-1'],
    );
  });

  // #1274 recurrence (2026-12-18, production): the in-place save
  // deletes only this version's ingredient rows, so an incoming ID
  // owned by a DIFFERENT version still violated ingredients_pkey and
  // the save 500ed — the #1277 remap covered only the new-version
  // path. Foreign IDs must be remapped to fresh IDs on the in-place
  // path too, with instruction references following the remap.
  test('remaps ingredient IDs owned by another version on in-place save (#1274 recurrence)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation((async (
      sql: string,
      params?: unknown[],
    ) => {
      if (sql.includes('update recipe_versions')) {
        return {...makeQueryResult([{id: 'version-uuid-1'}]), rowCount: 1};
      }
      if (sql.includes('recipe_version_id from ingredients')) {
        return makeQueryResult([
          {id: 'ingredient-uuid-1', recipe_version_id: 'version-uuid-other'},
        ]);
      }
      if (sql.startsWith('select id from ingredients')) {
        return makeQueryResult(
          ((params?.[1] ?? []) as string[]).map(id => ({id})),
        );
      }
      return makeQueryResult([makeRecipeDetailRow()]);
    }) as typeof mockQuery);
    await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({
          ingredients: [
            {
              sortOrder: 0,
              kind: 'ingredient',
              name: 'Flour',
              quantity: 2,
              unit: 'cups',
              notes: 'changed note',
              isOptional: false,
              id: 'ingredient-uuid-1',
            },
          ],
          instructions: [
            {
              stepNumber: 1,
              body: 'Mix the flour.',
              ingredientReferences: ['ingredient-uuid-1'],
            },
          ],
        }),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    const ingredientCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into ingredients'),
    );
    const freshId = ingredientCall?.[1]?.[7];
    expect(freshId).toEqual(expect.any(String));
    expect(freshId).not.toBe('ingredient-uuid-1');
    const instructionCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into instructions'),
    );
    expect(instructionCall?.[1]?.[5]).toBe(JSON.stringify([freshId]));
  });

  // #1274: a payload that duplicates one ingredient ID would insert
  // the same primary key twice in one save — the second occurrence
  // must get a fresh ID while references keep pointing at the first.
  test('remaps a duplicated ingredient ID within one in-place save (#1274)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation((async (
      sql: string,
      params?: unknown[],
    ) => {
      if (sql.includes('update recipe_versions')) {
        return {...makeQueryResult([{id: 'version-uuid-1'}]), rowCount: 1};
      }
      if (sql.includes('recipe_version_id from ingredients')) {
        return makeQueryResult([]);
      }
      if (sql.startsWith('select id from ingredients')) {
        return makeQueryResult(
          ((params?.[1] ?? []) as string[]).map(id => ({id})),
        );
      }
      return makeQueryResult([makeRecipeDetailRow()]);
    }) as typeof mockQuery);
    await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({
          ingredients: [
            {
              sortOrder: 0,
              kind: 'ingredient',
              name: 'Flour',
              quantity: 2,
              unit: 'cups',
              notes: null,
              isOptional: false,
              id: 'ingredient-uuid-1',
            },
            {
              sortOrder: 1,
              kind: 'ingredient',
              name: 'Flour (second bag)',
              quantity: 1,
              unit: 'cups',
              notes: null,
              isOptional: false,
              id: 'ingredient-uuid-1',
            },
          ],
          instructions: [
            {
              stepNumber: 1,
              body: 'Mix the flour.',
              ingredientReferences: ['ingredient-uuid-1'],
            },
          ],
        }),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    const ingredientCalls = mockQuery.mock.calls.filter(([sql]) =>
      (sql as string).includes('insert into ingredients'),
    );
    expect(ingredientCalls).toHaveLength(2);
    const insertedIds = ingredientCalls.map(call => call[1]?.[7]);
    expect(insertedIds[0]).toBe('ingredient-uuid-1');
    expect(insertedIds[1]).toEqual(expect.any(String));
    expect(insertedIds[1]).not.toBe('ingredient-uuid-1');
    const instructionCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into instructions'),
    );
    expect(instructionCall?.[1]?.[5]).toBe(
      JSON.stringify(['ingredient-uuid-1']),
    );
  });

  // #1274: an ID owned by THIS version is preserved verbatim (the
  // delete clears its row first) — and the ownership lookup tolerates
  // a bare-array query result (#738 shape).
  test('preserves ingredient IDs owned by this version on in-place save (#1274)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation((async (
      sql: string,
      params?: unknown[],
    ) => {
      if (sql.includes('update recipe_versions')) {
        return {...makeQueryResult([{id: 'version-uuid-1'}]), rowCount: 1};
      }
      if (sql.includes('recipe_version_id from ingredients')) {
        return [
          {id: 'ingredient-uuid-1', recipe_version_id: 'version-uuid-1'},
        ];
      }
      if (sql.startsWith('select id from ingredients')) {
        return makeQueryResult(
          ((params?.[1] ?? []) as string[]).map(id => ({id})),
        );
      }
      return makeQueryResult([makeRecipeDetailRow()]);
    }) as typeof mockQuery);
    await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({
          ingredients: [
            {
              sortOrder: 0,
              kind: 'ingredient',
              name: 'Flour',
              quantity: 2,
              unit: 'cups',
              notes: 'changed note',
              isOptional: false,
              id: 'ingredient-uuid-1',
            },
          ],
          instructions: [
            {
              stepNumber: 1,
              body: 'Mix the flour.',
              ingredientReferences: ['ingredient-uuid-1'],
            },
          ],
        }),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    const ingredientCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into ingredients'),
    );
    expect(ingredientCall?.[1]?.[7]).toBe('ingredient-uuid-1');
  });

  // #1274: an ownership lookup result with no rows array (#738
  // defensive shape) reads as "no foreign IDs" and the save proceeds.
  test('tolerates an ownership lookup result with no rows on in-place save (#1274)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockImplementation((async (
      sql: string,
      params?: unknown[],
    ) => {
      if (sql.includes('update recipe_versions')) {
        return {...makeQueryResult([{id: 'version-uuid-1'}]), rowCount: 1};
      }
      if (sql.includes('recipe_version_id from ingredients')) {
        return {};
      }
      if (sql.startsWith('select id from ingredients')) {
        return makeQueryResult(
          ((params?.[1] ?? []) as string[]).map(id => ({id})),
        );
      }
      return makeQueryResult([makeRecipeDetailRow()]);
    }) as typeof mockQuery);
    const result = await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput(),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    expect(result.title).toBe('Test Recipe');
  });

  // Regression for #394: an editable-version save changes what meal
  // detail reads for each member meal, so it must advance those meals'
  // updated_at (their ETag token) as part of the save — the metadata-only
  // path (saveRecipeMetadata) already does; this path must not lag it.
  test('advances member meals updated_at when updating an existing version', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce({
        ...makeQueryResult([{id: 'version-uuid-1'}]),
        rowCount: 1,
      })
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    const result = await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput(),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    expect(result.title).toBe('Test Recipe');
    const touchCall = mockQuery.mock.calls.find(([sql]) =>
      (sql).includes('update meals'),
    );
    expect(touchCall).toBeDefined();
    expect(touchCall?.[0]).toContain(
      'select meal_id from meal_recipes where recipe_id = $1',
    );
    expect(touchCall?.[1]).toEqual(['recipe-uuid-1']);
  });

  test('does not write a lineage status on update (#610)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce({
        ...makeQueryResult([{id: 'version-uuid-1'}]),
        rowCount: 1,
      })
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput(),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    expect(mockQuery).not.toHaveBeenCalledWith(
      expect.stringContaining('update recipes set status'),
      expect.anything(),
    );
  });

  test('throws RecipeNotFoundError when update misses', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce({...makeQueryResult([]), rowCount: 0});
    await expect(
      saveRecipeFromInput(
        {
          userId: 'user-uuid-1',
          input: makeRecipeInput(),
          recipeId: 'missing',
          versionId: 'missing-version',
        },
        mockQuery,
      ),
    ).rejects.toThrow(RecipeNotFoundError);
  });

  test('throws RecipeNotFoundError when detail fetch returns no row', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([]));
    await expect(
      saveRecipeFromInput(
        {userId: 'user-uuid-1', input: makeRecipeInput()},
        mockQuery,
      ),
    ).rejects.toThrow(RecipeNotFoundError);
  });

  test('throws when lineage creation returns no id', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    await expect(
      saveRecipeFromInput(
        {userId: 'user-uuid-1', input: makeRecipeInput()},
        mockQuery,
      ),
    ).rejects.toThrow('Failed to create recipe lineage');
  });

  test('throws when version creation returns no id', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([]));
    await expect(
      saveRecipeFromInput(
        {userId: 'user-uuid-1', input: makeRecipeInput()},
        mockQuery,
      ),
    ).rejects.toThrow('Failed to create recipe version');
  });

  // #969: the create path's provenance/visibility write carries the
  // internal/test guard in SQL — a flagged owner (users.is_internal_test)
  // is forced to 'private' by the CASE, whatever visibility was resolved
  // (here the public-by-default for an original recipe), and the owner
  // id rides along as the guard's parameter. This one write covers
  // manual create, every import path, and MCP create_recipe.
  test('guards the create visibility write with the owner internal/test flag (#969)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({visibility: 'public'}),
      },
      mockQuery,
    );
    const provenanceCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('set provenance_source'),
    );
    expect(provenanceCall).toBeDefined();
    expect(provenanceCall?.[0]).toContain('is_internal_test');
    expect(provenanceCall?.[0]).toContain("'private'");
    expect(provenanceCall?.[1]).toEqual([
      'recipe-uuid-1',
      expect.anything(),
      null,
      null,
      'public',
      'user-uuid-1',
    ]);
  });

  test('throws RecipeNotFoundError when version update omits recipeId', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce({
      ...makeQueryResult([{id: 'version-uuid-1'}]),
      rowCount: 1,
    });
    await expect(
      saveRecipeFromInput(
        {
          userId: 'user-uuid-1',
          input: makeRecipeInput(),
          versionId: 'version-uuid-1',
        },
        mockQuery,
      ),
    ).rejects.toThrow(RecipeNotFoundError);
  });

});

describe('saveRecipeContentAsNewVersion (#1106)', () => {
  test('branches a new version from the active one and activates it', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    const result = await saveRecipeContentAsNewVersion(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({title: 'Branched Title'}),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
        fallbackTips: ['Stored tip'],
      },
      mockQuery,
    );
    expect(result.title).toBe('Test Recipe');
    const insertCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into recipe_versions'),
    );
    expect(insertCall).toBeDefined();
    // version_number 2, created via tweak_manual, derived from the
    // previously active version, carrying the fallback tips because
    // the input omitted them.
    expect(insertCall?.[1]).toEqual([
      'recipe-uuid-1',
      2,
      'Branched Title',
      'A test recipe',
      4,
      15,
      30,
      45,
      null,
      null,
      JSON.stringify(['Stored tip']),
      'tweak_manual',
      null,
      'version-uuid-1',
      null,
    ]);
    // The new version becomes current; the old one is never updated.
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('update recipes set active_version_id'),
      ['recipe-uuid-1', 'version-uuid-2'],
    );
    const updateVersionCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('update recipe_versions set'),
    );
    expect(updateVersionCall).toBeUndefined();
  });

  test('throws RecipeNotFoundError when the detail fetch returns no row', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValue(makeQueryResult([]));
    await expect(
      saveRecipeContentAsNewVersion(
        {
          userId: 'user-uuid-1',
          input: makeRecipeInput(),
          recipeId: 'recipe-uuid-1',
          versionId: 'version-uuid-1',
        },
        mockQuery,
      ),
    ).rejects.toThrow(RecipeNotFoundError);
  });

  test('throws when the new-version insert returns no id (#1285 tranche 9)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([]));
    await expect(
      saveRecipeContentAsNewVersion(
        {
          userId: 'user-uuid-1',
          input: makeRecipeInput(),
          recipeId: 'recipe-uuid-1',
          versionId: 'version-uuid-1',
        },
        mockQuery,
      ),
    ).rejects.toThrow('Failed to create version');
  });

  // #1274 regression: the input carries the source version's
  // ingredient IDs, whose rows still exist — inserting them into the
  // new version violated ingredients_pkey and every content edit
  // 500ed. The new version must get fresh ingredient IDs, with
  // instruction references remapped to them so they still resolve.
  test('inserts fresh ingredient IDs, not the source version IDs (#1274)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id})),
            )
          : makeQueryResult([makeRecipeDetailRow()])) as typeof mockQuery);
    await saveRecipeContentAsNewVersion(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({
          ingredients: [
            {
              sortOrder: 0,
              kind: 'ingredient',
              name: 'Flour',
              quantity: 2,
              unit: 'cups',
              notes: 'changed note',
              isOptional: false,
              id: 'ingredient-uuid-1',
            },
          ],
          instructions: [
            {
              stepNumber: 1,
              body: 'Mix the flour.',
              ingredientReferences: ['ingredient-uuid-1'],
            },
          ],
        }),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    const ingredientCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into ingredients'),
    );
    const freshId = ingredientCall?.[1]?.[7];
    expect(freshId).toEqual(expect.any(String));
    expect(freshId).not.toBe('ingredient-uuid-1');
    const instructionCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into instructions'),
    );
    expect(instructionCall?.[1]?.[5]).toBe(JSON.stringify([freshId]));
  });
});

describe('saveNewRecipeFromInput', () => {
  test('creates a recipe and returns ids with detail', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    const result = await saveNewRecipeFromInput(
      {userId: 'user-uuid-1', input: makeRecipeInput(), createdVia: 'manual'},
      mockQuery,
    );
    expect(result.recipeId).toBe('recipe-uuid-1');
    expect(result.versionId).toBe('version-uuid-1');
    expect(result.recipe.title).toBe('Test Recipe');
  });

  // #535: the shared save layer is what covers the import routes, AI
  // create-session saves, and bulk import — they all call this function.
  test('schedules auto-image generation for an imageless save', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        supabaseUid: 'supabase-uid-1',
        input: makeRecipeInput({sourceUrl: 'https://example.com/recipe'}),
        createdVia: 'import_url',
      },
      mockQuery,
    );
    expect(mockScheduleAutoGenerateRecipeImage).toHaveBeenCalledTimes(1);
    expect(mockScheduleAutoGenerateRecipeImage).toHaveBeenCalledWith(
      {
        userId: 'user-uuid-1',
        supabaseUid: 'supabase-uid-1',
        recipe: expect.objectContaining({
          recipeId: 'recipe-uuid-1',
          versionId: 'version-uuid-1',
          imageUrl: null,
        }) as AutoImageRecipeContext,
      },
      mockQuery,
    );
  });

  test('does not schedule auto-image when the save already has an image', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(
        makeQueryResult([
          makeRecipeDetailRow({image_url: 'https://cdn.example/photo.png'}),
        ]),
      );
    await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        supabaseUid: 'supabase-uid-1',
        input: makeRecipeInput({sourceUrl: 'https://example.com/recipe'}),
        createdVia: 'import_url',
      },
      mockQuery,
    );
    expect(mockScheduleAutoGenerateRecipeImage).not.toHaveBeenCalled();
  });

  test('does not schedule auto-image without a supabaseUid', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveNewRecipeFromInput(
      {userId: 'user-uuid-1', input: makeRecipeInput(), createdVia: 'manual'},
      mockQuery,
    );
    expect(mockScheduleAutoGenerateRecipeImage).not.toHaveBeenCalled();
  });

  test('throws RecipeNotFoundError when detail fetch returns no row', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([]));
    await expect(
      saveNewRecipeFromInput(
        {userId: 'user-uuid-1', input: makeRecipeInput(), createdVia: 'manual'},
        mockQuery,
      ),
    ).rejects.toThrow(RecipeNotFoundError);
  });
  // #1078: the deterministic matcher runs on create — an instruction
  // whose text mentions an ingredient is stored with that ingredient's
  // (server-assigned) ID in its references, with no client-sent links.
  test('stores deterministic matcher links on create (#1078)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id}))
            )
          : makeQueryResult([makeRecipeDetailRow()])) as typeof mockQuery);
    await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({
          instructions: [{stepNumber: 1, body: 'Mix the flour into a dough.'}],
        }),
        createdVia: 'manual',
      },
      mockQuery,
    );
    const ingredientCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into ingredients'),
    );
    const assignedIngredientId = ingredientCall?.[1]?.[7];
    expect(assignedIngredientId).toEqual(expect.any(String));
    const instructionCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('insert into instructions'),
    );
    expect(instructionCall?.[1]?.[5]).toBe(
      JSON.stringify([assignedIngredientId]),
    );
    // Manual creates get matcher links only — no AI pass.
    expect(mockLinkIngredientsWithAi).not.toHaveBeenCalled();
  });

  // #1078: an import save runs the AI linking pass once, after the
  // save, and persists its proposal over the matcher links.
  test('runs the AI linking pass once on import saves (#1078)', async () => {
    mockLinkIngredientsWithAi.mockResolvedValue({
      links: [
        {
          instructionId: 'instruction-uuid-1',
          ingredientIds: ['ingredient-uuid-1'],
        },
      ],
      unreferencedIngredientIds: [],
      source: 'ai',
    });
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({sourceUrl: 'https://example.com/recipe'}),
        createdVia: 'import_url',
      },
      mockQuery,
    );
    expect(mockLinkIngredientsWithAi).toHaveBeenCalledTimes(1);
    const updateCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes(
        'update instructions set ingredient_references',
      ),
    );
    expect(updateCall?.[1]).toEqual([
      'instruction-uuid-1',
      JSON.stringify(['ingredient-uuid-1']),
      'version-uuid-1',
    ]);
  });

  // #1068/#1078: an import with no collective mention skips the
  // finalize repair pass, so the post-save pass is the one AI call.
  test('runs the post-save AI linking pass once when finalize did not (#1068)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({
          sourceUrl: 'https://example.com/recipe',
          instructions: [{stepNumber: 1, body: 'Preheat the oven to 350 degrees.'}],
        }),
        createdVia: 'import_url',
      },
      mockQuery,
    );
    expect(mockLinkIngredientsWithAi).toHaveBeenCalledTimes(1);
  });

  // #1078: an AI-pass failure never fails the import — the save still
  // returns its (matcher-linked) recipe.
  test('import save survives an AI linking failure (#1078)', async () => {
    mockLinkIngredientsWithAi.mockRejectedValue(new Error('boom'));
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    const result = await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput({sourceUrl: 'https://example.com/recipe'}),
        createdVia: 'import_text',
      },
      mockQuery,
    );
    expect(result.recipeId).toBe('recipe-uuid-1');
    expect(result.recipe.title).toBe('Test Recipe');
  });
});

describe('instructionsRewordedAt set/clear semantics (#1081)', () => {
  const rewordedCalls = (mockQuery: ReturnType<typeof createMockQuery>) =>
    mockQuery.mock.calls.filter(([sql]) =>
      (sql as string).includes('update recipes set instructions_reworded_at'),
    );

  test('create with instructionsReworded stamps the timestamp (import path persisting the flag)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput(),
        createdVia: 'import_text',
        instructionsReworded: true,
      },
      mockQuery,
    );
    const calls = rewordedCalls(mockQuery);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toContain('instructions_reworded_at = now()');
    expect(calls[0]?.[1]).toEqual(['recipe-uuid-1']);
  });

  test('create without the flag does not stamp the timestamp', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveRecipeFromInput(
      {userId: 'user-uuid-1', input: makeRecipeInput()},
      mockQuery,
    );
    expect(rewordedCalls(mockQuery)).toHaveLength(0);
  });

  test('a hand content edit of an existing version clears the timestamp', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce({
        ...makeQueryResult([{id: 'version-uuid-1'}]),
        rowCount: 1,
      })
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveRecipeFromInput(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput(),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
      },
      mockQuery,
    );
    const calls = rewordedCalls(mockQuery);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toContain('instructions_reworded_at = null');
  });

  test('a new-version save stamps instead of clearing when it applies a rewording', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveRecipeContentAsNewVersion(
      {
        userId: 'user-uuid-1',
        input: makeRecipeInput(),
        recipeId: 'recipe-uuid-1',
        versionId: 'version-uuid-1',
        markInstructionsReworded: true,
      },
      mockQuery,
    );
    const calls = rewordedCalls(mockQuery);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toContain('instructions_reworded_at = now()');
  });
});

describe('saveRecipeFromInput provenance author branches (#1285 tranche 9)', () => {
  const saveAndCaptureAuthor = async (
    inputOverrides: Record<string, unknown>,
    provenanceAuthor?: string,
  ) => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValue(makeQueryResult([makeRecipeDetailRow()]));
    await saveNewRecipeFromInput(
      {
        userId: 'user-uuid-1',
        createdVia: 'manual',
        input: makeRecipeInput(inputOverrides as never),
        ...(provenanceAuthor !== undefined ? {provenanceAuthor} : {}),
      } as never,
      mockQuery,
    );
    const provenanceCall = mockQuery.mock.calls.find(([sql]) =>
      (sql as string).includes('set provenance_source'),
    );
    return (provenanceCall?.[1] as unknown[])?.[3];
  };

  test('stores the explicit provenance author when one is declared', async () => {
    await expect(
      saveAndCaptureAuthor({
        provenance: {source: 'other', detail: 'a cookbook', author: 'Julia'},
      }),
    ).resolves.toBe('Julia');
  });

  test('falls back to the captured author when the declared author is blank', async () => {
    await expect(
      saveAndCaptureAuthor(
        {provenance: {source: 'other', detail: 'a cookbook', author: '  '}},
        'Captured Author',
      ),
    ).resolves.toBe('Captured Author');
  });
});
