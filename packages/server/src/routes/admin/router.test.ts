import {jest} from '@jest/globals';
import request from 'supertest';

import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {makeIngredient} from '../../test/fixtures/ingredient.js';
import {makeInstruction} from '../../test/fixtures/instruction.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {makeSubscriptionRow} from '../../test/mockBilling.js';
import {nockAnthropicMessage} from '../../test/mockNockAnthropic.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});
const AUTH = 'Bearer <redacted>';

const RECIPE_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = 'owner-uuid-1';

// Delegating mocks for the three AI/flow modules the admin actions
// invoke (same pattern as tweakVersionWithAi.test.ts): each test
// installs the implementation it needs.
const actualAutoImage =
  await import('../../lib/autoGenerateRecipeImage.js');
const mockAutoGenerateRecipeImage =
  jest.fn<typeof actualAutoImage.autoGenerateRecipeImage>();
jest.unstable_mockModule('../../lib/autoGenerateRecipeImage.js', () => ({
  autoGenerateRecipeImage: (
    ...args: Parameters<typeof actualAutoImage.autoGenerateRecipeImage>
  ) => mockAutoGenerateRecipeImage(...args),
  autoImageContextFromDetail: actualAutoImage.autoImageContextFromDetail,
  scheduleAutoGenerateRecipeImage:
    actualAutoImage.scheduleAutoGenerateRecipeImage,
}));

const actualLink = await import('../../lib/linkIngredientsWithAi.js');
const mockLinkIngredientsWithAi =
  jest.fn<typeof actualLink.linkIngredientsWithAi>();
jest.unstable_mockModule('../../lib/linkIngredientsWithAi.js', () => ({
  linkIngredientsWithAi: (
    ...args: Parameters<typeof actualLink.linkIngredientsWithAi>
  ) => mockLinkIngredientsWithAi(...args),
  mergeAiIngredientLinks: actualLink.mergeAiIngredientLinks,
}));

const actualPrepare =
  await import('../../lib/prepareImportedRecipeInput.js');
const mockPrepareImportedRecipeInput =
  jest.fn<typeof actualPrepare.prepareImportedRecipeInput>();
jest.unstable_mockModule('../../lib/prepareImportedRecipeInput.js', () => ({
  prepareImportedRecipeInput: (
    ...args: Parameters<typeof actualPrepare.prepareImportedRecipeInput>
  ) => mockPrepareImportedRecipeInput(...args),
}));

type DetailRow = ReturnType<typeof makeRecipeDetailRow> & {
  provenance_source?: string | null;
  provenance_detail?: string | null;
};

/**
 * SQL-routing mock: requireAdmin's lookup is answered from `isAdmin`,
 * the owner lookup / candidate list / detail query return the
 * fixtures, billing + metering queries return a Plus owner with
 * quota, and everything else resolves empty.
 */
const routeQueries = (
  detailRow: DetailRow | null,
  isAdmin = true,
  opts: {
    detailMissing?: boolean;
    quotaAllowed?: boolean;
    versionEmpty?: boolean;
    ownerIsInternalTest?: boolean;
  } = {},
) => {
  mockQuery.mockImplementation(((text: string, params?: unknown[]) => {
    if (text.includes('is_admin')) {
      return Promise.resolve(makeQueryResult([{is_admin: isAdmin}]));
    }
    if (text.includes('owner_supabase_uid')) {
      return Promise.resolve(
        detailRow || opts.detailMissing
          ? makeQueryResult([
              {
                owner_id: OWNER_ID,
                owner_email: 'owner@example.com',
                owner_supabase_uid: 'supabase-owner-1',
                owner_is_internal_test: opts.ownerIsInternalTest === true,
              },
            ])
          : makeQueryResult([]),
      );
    }
    if (text.includes('as recipe_id')) {
      return Promise.resolve(
        makeQueryResult([
          {
            recipe_id: RECIPE_ID,
            owner_id: OWNER_ID,
            owner_email: 'owner@example.com',
          },
        ]),
      );
    }
    if (text.includes('share_token_hash')) {
      // Batched detail load (#957): params[0] is the requested id
      // list, and getDataQuality keys rows by their id — return one
      // row per requested id with that id, not the fixture default.
      if (Array.isArray(params?.[0])) {
        const requested = params[0] as string[];
        return Promise.resolve(
          detailRow && !opts.detailMissing
            ? makeQueryResult(requested.map(id => ({...detailRow, id})))
            : makeQueryResult([]),
        );
      }
      return Promise.resolve(
        detailRow && !opts.detailMissing
          ? makeQueryResult([detailRow])
          : makeQueryResult([]),
      );
    }
    if (text.includes('entitlement_overrides')) {
      return Promise.resolve(makeQueryResult([]));
    }
    if (text.includes('from subscriptions')) {
      return Promise.resolve(makeQueryResult([makeSubscriptionRow('plus')]));
    }
    if (text.includes('with locked')) {
      return Promise.resolve(
        makeQueryResult([
          {
            calls: 1,
            period_start: '2026-12-01',
            allowed: opts.quotaAllowed ?? true,
          },
        ]),
      );
    }
    if (text.includes('from ai_usage')) {
      return Promise.resolve(makeQueryResult([{calls: 0}]));
    }
    if (text.includes('max(version_number)')) {
      return Promise.resolve(makeQueryResult([{max: 1}]));
    }
    if (text.includes('select id from ingredients where recipe_version_id')) {
      // The new-version save validates instruction references against
      // the version's ingredients (#643); the fixture ingredients are
      // inserted with their ids preserved, so every requested id rows.
      const requested = (params?.[1] ?? []) as string[];
      return Promise.resolve(
        makeQueryResult(requested.map(id => ({id}))),
      );
    }
    if (text.includes('insert into recipe_versions')) {
      return Promise.resolve(
        opts.versionEmpty
          ? makeQueryResult([])
          : makeQueryResult([{id: 'version-uuid-2'}]),
      );
    }
    if (text.includes('from ingredient_nutrition_candidates')) {
      // Single-candidate lookup for the confirm action (#1051): the
      // two-param form returns the fixture candidate; the list form
      // (one param) resolves empty.
      if ((params?.length ?? 0) >= 2) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'candidate-uuid-1',
              provenance: 'usda_fdc',
              source_ref: '172000',
              source_dataset: 'sr_legacy',
              source_brand: null,
              matched_name: 'Tahini paste',
              score: 0.55,
              calories_kcal: 595,
              protein_g: 17,
              carbs_g: 21,
              fiber_g: 9,
              fat_g: 54,
              sodium_mg: 35,
              sugar_g: 0,
            },
          ]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }
    if (
      text.includes("match_status = 'confirmed'") ||
      text.includes("match_status = 'auto'")
    ) {
      return Promise.resolve(makeQueryResult([{id: 'nutrition-uuid-1'}]));
    }
    return Promise.resolve(makeQueryResult([]));
  }) as never);
};

const findCall = (needle: string) =>
  mockQuery.mock.calls.find(([text]) =>
    typeof text === 'string' && text.includes(needle),
  );

beforeEach(() => {
  mockAutoGenerateRecipeImage.mockReset();
  mockLinkIngredientsWithAi.mockReset();
  mockPrepareImportedRecipeInput.mockReset();
});

describe('GET /admin/data-quality', () => {
  test('returns 403 for a non-admin caller', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow(), false);
    const res = await request(getApp())
      .get('/api/admin/data-quality')
      .set('Authorization', AUTH);
    expect(res.status).toBe(403);
  });

  test('lists a recipe with missing data across all users', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .get('/api/admin/data-quality')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    const items = responseBody(res).items as unknown as {
      recipeId: string;
      ownerEmail: string;
      issues: string[];
      canReword: boolean;
      canMakePublic: boolean;
    }[];
    expect(items).toHaveLength(1);
    expect(items[0]?.ownerEmail).toBe('owner@example.com');
    expect(items[0]?.issues).toEqual(
      expect.arrayContaining(['no-image', 'no-provenance', 'never-linked']),
    );
    // Private recipe: reword offered; make-public blocked until
    // provenance is set (Stephen's #831 answers).
    expect(items[0]?.canReword).toBe(true);
    expect(items[0]?.canMakePublic).toBe(false);
  });

  test('skips a candidate whose detail row has vanished (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(null);
    const res = await request(getApp())
      .get('/api/admin/data-quality')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).items).toEqual([]);
  });

  test('treats an instruction with no stored references as never linked (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({
        instructions: [
          makeInstruction({
            ingredientReferences: undefined as unknown as string[],
          }),
        ],
      }),
    );
    const res = await request(getApp())
      .get('/api/admin/data-quality')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    const items = responseBody(res).items as unknown as {issues: string[]}[];
    expect(items[0]?.issues).toEqual(expect.arrayContaining(['never-linked']));
  });

  test('excludes recipes with no issues', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const row: DetailRow = {
      ...makeRecipeDetailRow({
        image_url: 'https://example.com/pasta.jpg',
        ingredients: [makeIngredient()],
        instructions: [
          makeInstruction({
            body: 'Mix the flour.',
            ingredientReferences: ['ingredient-uuid-1'],
          }),
        ],
      }),
      provenance_source: 'original',
      provenance_detail: null,
    };
    routeQueries(row);
    const res = await request(getApp())
      .get('/api/admin/data-quality')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).items).toEqual([]);
  });
});

describe('POST /admin/data-quality/:recipeId/generate-image', () => {
  test('invokes the auto-generate flow for the owner', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockAutoGenerateRecipeImage.mockResolvedValue('attached');
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/generate-image`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('attached');
    expect(mockAutoGenerateRecipeImage).toHaveBeenCalledTimes(1);
    const args = mockAutoGenerateRecipeImage.mock.calls[0]?.[0];
    expect(args?.userId).toBe(OWNER_ID);
    expect(args?.supabaseUid).toBe('supabase-owner-1');
  });

  test('skips a recipe that already has an image', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({image_url: 'https://example.com/pasta.jpg'}),
    );
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/generate-image`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('skipped-has-image');
    expect(mockAutoGenerateRecipeImage).not.toHaveBeenCalled();
  });

  test('returns 404 for an unknown recipe', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(null);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/generate-image`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('returns 404 for a malformed recipe id (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post('/api/admin/data-quality/not-a-uuid/generate-image')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
    expect(mockAutoGenerateRecipeImage).not.toHaveBeenCalled();
  });

  test('returns 404 when the owner exists but the detail row has vanished (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow(), true, {detailMissing: true});
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/generate-image`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });
});

describe('POST /admin/data-quality/:recipeId/generate-image outcomes (#903)', () => {
  test('a failed generation is a visible 502, not a silent 200', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockAutoGenerateRecipeImage.mockResolvedValue('failed');
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/generate-image`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(502);
    expect(responseBody(res).outcome).toBe('failed');
    expect(responseBody(res).error).toContain('stays in the queue');
  });

  test('an already-attempted skip is a visible 409', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockAutoGenerateRecipeImage.mockResolvedValue(
      'skipped-already-attempted',
    );
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/generate-image`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(409);
    expect(responseBody(res).outcome).toBe('skipped-already-attempted');
  });

  test('a quota-exhausted skip is a visible 429', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockAutoGenerateRecipeImage.mockResolvedValue('skipped-quota-exhausted');
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/generate-image`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(429);
    expect(responseBody(res).outcome).toBe('skipped-quota-exhausted');
  });
});

describe('POST /admin/data-quality/generate-images (#903)', () => {
  test('backfill all reports the per-recipe outcome for the no-image queue', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockAutoGenerateRecipeImage.mockResolvedValue('attached');
    const res = await request(getApp())
      .post('/api/admin/data-quality/generate-images')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).results).toEqual([
      {recipeId: RECIPE_ID, title: 'Test Recipe', outcome: 'attached'},
    ]);
    expect(mockAutoGenerateRecipeImage).toHaveBeenCalledTimes(1);
    const args = mockAutoGenerateRecipeImage.mock.calls[0]?.[0];
    expect(args?.userId).toBe(OWNER_ID);
    expect(args?.supabaseUid).toBe('supabase-owner-1');
  });

  test('backfill all still reports a failed outcome per recipe (no silent no-op)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockAutoGenerateRecipeImage.mockResolvedValue('failed');
    const res = await request(getApp())
      .post('/api/admin/data-quality/generate-images')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).results).toEqual([
      {recipeId: RECIPE_ID, title: 'Test Recipe', outcome: 'failed'},
    ]);
  });

  test('backfill all skips recipes that already have an image', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({image_url: 'https://example.com/pasta.jpg'}),
    );
    const res = await request(getApp())
      .post('/api/admin/data-quality/generate-images')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).results).toEqual([]);
    expect(mockAutoGenerateRecipeImage).not.toHaveBeenCalled();
  });

  test('backfill all returns 403 for a non-admin caller', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow(), false);
    const res = await request(getApp())
      .post('/api/admin/data-quality/generate-images')
      .set('Authorization', AUTH);
    expect(res.status).toBe(403);
    expect(mockAutoGenerateRecipeImage).not.toHaveBeenCalled();
  });
});

describe('POST /admin/data-quality/:recipeId/link-ingredients', () => {
  test('runs the linking pass and persists the links', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [],
      rewordedSteps: [],
      links: [
        {instructionId: 'instruction-uuid-1', ingredientIds: ['ingredient-uuid-1']},
      ],
      unreferencedIngredientIds: [],
      source: 'ai',
    });
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/link-ingredients`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('linked');
    const update = findCall('update instructions set ingredient_references');
    expect(update).toBeDefined();
    expect(update?.[1]).toEqual([
      'instruction-uuid-1',
      JSON.stringify(['ingredient-uuid-1']),
      'version-uuid-1',
    ]);
  });

  test('reports the collective resolutions expanded for display (#1081 tranche 2b)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({
        ingredients: [
          makeIngredient({id: 'ingredient-uuid-1', name: 'Carrots'}),
          makeIngredient({id: 'ingredient-uuid-2', name: 'Onions', sortOrder: 1}),
        ],
        instructions: [
          makeInstruction({id: 'instruction-uuid-1', stepNumber: 3}),
        ],
      }),
    );
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [
        {
          instructionId: 'instruction-uuid-1',
          term: 'vegetables',
          ingredientIds: ['ingredient-uuid-1', 'ingredient-uuid-2'],
        },
        // A resolution pointing at a step the recipe does not have
        // cannot be displayed honestly and is dropped.
        {
          instructionId: 'instruction-ghost',
          term: 'spices',
          ingredientIds: ['ingredient-uuid-1', 'ingredient-uuid-2'],
        },
      ],
      rewordedSteps: [],
      links: [
        {
          instructionId: 'instruction-uuid-1',
          ingredientIds: ['ingredient-uuid-1', 'ingredient-uuid-2'],
        },
      ],
      unreferencedIngredientIds: [],
      source: 'ai',
    });
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/link-ingredients`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).resolvedCollectives).toEqual([
      {term: 'vegetables', stepNumber: 3, ingredientNames: ['Carrots', 'Onions']},
    ]);
  });

  test('applies rewordings directly as a NEW VERSION (#1081 final tranche)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({
        ingredients: [
          makeIngredient({id: 'ingredient-uuid-1', name: 'Carrots'}),
          makeIngredient({id: 'ingredient-uuid-2', name: 'Onions', sortOrder: 1}),
        ],
        instructions: [
          makeInstruction({
            id: 'instruction-uuid-1',
            body: 'Add the vegetables.',
          }),
        ],
      }),
    );
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [
        {
          instructionId: 'instruction-uuid-1',
          term: 'vegetables',
          ingredientIds: ['ingredient-uuid-1', 'ingredient-uuid-2'],
        },
      ],
      rewordedSteps: [
        {
          instructionId: 'instruction-uuid-1',
          text: 'Add the carrots and onions.',
        },
      ],
      links: [
        {
          instructionId: 'instruction-uuid-1',
          ingredientIds: ['ingredient-uuid-1', 'ingredient-uuid-2'],
        },
      ],
      unreferencedIngredientIds: [],
      source: 'ai',
    });
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/link-ingredients`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(201);
    expect(responseBody(res).outcome).toBe('linked-and-reworded');
    expect(responseBody(res).rewordedSteps).toEqual([
      {stepNumber: 1, text: 'Add the carrots and onions.'},
    ]);
    // Stephen's condition: applying creates a new version (revertible),
    // never an in-place overwrite of the current version's steps.
    expect(findCall('insert into recipe_versions')).toBeDefined();
    expect(
      findCall('update instructions set ingredient_references'),
    ).toBeUndefined();
    // The reworded state is stamped on the recipe record.
    const stamp = findCall('instructions_reworded_at = now()');
    expect(stamp).toBeDefined();
    expect(stamp?.[1]).toEqual([RECIPE_ID]);
    // The new version's instruction carries the reworded text.
    const insertInstruction = mockQuery.mock.calls.find(
      ([text, params]) =>
        typeof text === 'string' &&
        text.includes('insert into instructions') &&
        Array.isArray(params) &&
        params.includes('Add the carrots and onions.'),
    );
    expect(insertInstruction).toBeDefined();
  });

  test('persists a matcher-only fallback and reports its notice (#1077)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [],
      rewordedSteps: [],
      links: [
        {instructionId: 'instruction-uuid-1', ingredientIds: ['ingredient-uuid-1']},
      ],
      unreferencedIngredientIds: [],
      source: 'matcher-only',
      notice: 'AI linking was unavailable, so this proposal uses text matching only.',
    });
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/link-ingredients`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('linked-matcher-only');
    expect(responseBody(res).notice).toContain('text matching only');
    expect(findCall('update instructions set ingredient_references')).toBeDefined();
  });

  test('returns 404 for a malformed recipe id (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post('/api/admin/data-quality/not-a-uuid/link-ingredients')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
    expect(mockLinkIngredientsWithAi).not.toHaveBeenCalled();
  });

  test('returns 404 for an unknown recipe (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(null);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/link-ingredients`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
    expect(mockLinkIngredientsWithAi).not.toHaveBeenCalled();
  });

  test('runs on a partially-linked recipe and union-merges with stored links (#1079)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({
        instructions: [
          makeInstruction({ingredientReferences: ['ingredient-uuid-1']}),
        ],
      }),
    );
    mockLinkIngredientsWithAi.mockResolvedValue({
      resolvedCollectives: [],
      rewordedSteps: [],
      links: [
        {
          instructionId: 'instruction-uuid-1',
          ingredientIds: ['ingredient-uuid-2', 'ingredient-uuid-1'],
        },
      ],
      unreferencedIngredientIds: [],
      source: 'ai',
    });
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/link-ingredients`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('expanded-links');
    expect(mockLinkIngredientsWithAi).toHaveBeenCalled();
    const update = findCall('update instructions set ingredient_references');
    expect(update).toBeDefined();
    // The stored link is kept first and never dropped; the proposal's
    // duplicate of it is not repeated.
    expect(update?.[1]).toEqual([
      'instruction-uuid-1',
      JSON.stringify(['ingredient-uuid-1', 'ingredient-uuid-2']),
      'version-uuid-1',
    ]);
  });
});

describe('POST /admin/data-quality/:recipeId/provenance', () => {
  test('sets an explicit unknown provenance', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/provenance`)
      .set('Authorization', AUTH)
      .send({source: 'unknown', detail: null});
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('provenance-set');
    const update = findCall('set provenance_source');
    expect(update?.[1]).toEqual([RECIPE_ID, 'unknown', null]);
  });

  test('rejects a body that fails schema validation (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/provenance`)
      .set('Authorization', AUTH)
      .send({});
    expect(res.status).toBe(400);
    expect(findCall('set provenance_source')).toBeUndefined();
  });

  test('returns 404 for a malformed recipe id (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post('/api/admin/data-quality/not-a-uuid/provenance')
      .set('Authorization', AUTH)
      .send({source: 'unknown', detail: null});
    expect(res.status).toBe(404);
    expect(findCall('set provenance_source')).toBeUndefined();
  });

  test('returns 404 for an unknown recipe (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(null);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/provenance`)
      .set('Authorization', AUTH)
      .send({source: 'unknown', detail: null});
    expect(res.status).toBe(404);
    expect(findCall('set provenance_source')).toBeUndefined();
  });

  test('rejects a website provenance whose detail is not a URL', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/provenance`)
      .set('Authorization', AUTH)
      .send({source: 'import_url', detail: 'not a url'});
    expect(res.status).toBe(400);
  });
});

describe('POST /admin/data-quality/:recipeId/make-public', () => {
  test('refuses to publish without provenance', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/make-public`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(400);
    expect(responseBody(res).error).toContain('Set provenance first');
    expect(findCall("set visibility = 'public'")).toBeUndefined();
  });

  test('returns 404 for a malformed recipe id (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post('/api/admin/data-quality/not-a-uuid/make-public')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
    expect(findCall("set visibility = 'public'")).toBeUndefined();
  });

  test('returns 404 for an unknown recipe (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(null);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/make-public`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('reports already-public without rewriting visibility (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const row: DetailRow = {
      ...makeRecipeDetailRow({visibility: 'public'}),
      provenance_source: 'unknown',
      provenance_detail: null,
    };
    routeQueries(row);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/make-public`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('already-public');
    expect(findCall("set visibility = 'public'")).toBeUndefined();
  });

  test('refuses to publish a flagged internal/test owner recipe (#969)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const row: DetailRow = {
      ...makeRecipeDetailRow(),
      provenance_source: 'unknown',
      provenance_detail: null,
    };
    routeQueries(row, true, {ownerIsInternalTest: true});
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/make-public`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(403);
    expect(responseBody(res).error).toMatch(/internal test account/i);
    expect(findCall("set visibility = 'public'")).toBeUndefined();
  });

  test('publishes once provenance is set (unknown counts)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const row: DetailRow = {
      ...makeRecipeDetailRow(),
      provenance_source: 'unknown',
      provenance_detail: null,
    };
    routeQueries(row);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/make-public`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('made-public');
    expect(findCall("set visibility = 'public'")?.[1]).toEqual([RECIPE_ID]);
  });
});

describe('POST /admin/data-quality/:recipeId/reword', () => {
  const REWORD_RESPONSE = JSON.stringify({
    title: 'Test Recipe',
    description: 'Freshly worded description.',
    servings: 4,
    prepTimeMin: 10,
    cookTimeMin: 20,
    totalTimeMin: null,
    ingredients: [
      {
        sortOrder: 0,
        name: 'Flour',
        quantity: 2,
        unit: 'cups',
        notes: null,
        isOptional: false,
      },
    ],
    instructions: [{stepNumber: 1, body: 'Combine everything thoroughly.'}],
  });

  test('refuses to reword a non-private recipe', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow({visibility: 'public'}));
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(400);
    expect(responseBody(res).error).toContain('private');
  });

  const PREPARED_REWORD = {
    title: 'Test Recipe',
    description: 'Freshly worded description.',
    servings: 4,
    prepTimeMin: 10,
    cookTimeMin: 20,
    totalTimeMin: null,
    ingredients: [
      {
        sortOrder: 0,
        name: 'Flour',
        quantity: 2,
        unit: 'cups',
        notes: null,
        isOptional: false,
      },
    ],
    instructions: [{stepNumber: 1, body: 'Combine everything thoroughly.'}],
    tagIds: [],
  };

  test('returns 404 for a malformed recipe id (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post('/api/admin/data-quality/not-a-uuid/reword')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('returns 404 for an unknown recipe (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(null);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });

  test('returns 402 when the owner AI quota is exhausted (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow(), true, {quotaAllowed: false});
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(402);
    expect(responseBody(res).error).toBe('ai_quota_exhausted');
  });

  test('refunds the AI call and returns 422 when preparation rejects the import (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    nockAnthropicMessage(REWORD_RESPONSE);
    mockPrepareImportedRecipeInput.mockRejectedValue(
      new RecipeImportError('Reworded recipe failed validation'),
    );
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(422);
    expect(responseBody(res).error).toBe(
      'Reworded recipe failed validation',
    );
    expect(findCall('update ai_usage')).toBeDefined();
  });

  test('refunds the AI call and rethrows unexpected preparation errors (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    nockAnthropicMessage(REWORD_RESPONSE);
    mockPrepareImportedRecipeInput.mockRejectedValue(
      new Error('prepare exploded'),
    );
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(500);
    expect(findCall('update ai_usage')).toBeDefined();
  });

  test('fails when the new version insert returns no id (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow(), true, {versionEmpty: true});
    nockAnthropicMessage(REWORD_RESPONSE);
    mockPrepareImportedRecipeInput.mockResolvedValue(PREPARED_REWORD);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(500);
  });

  test('rewords a recipe whose ingredient has no quantity or unit (#845)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({
        ingredients: [makeIngredient({quantity: null, unit: null})],
      }),
    );
    nockAnthropicMessage(REWORD_RESPONSE);
    mockPrepareImportedRecipeInput.mockResolvedValue(PREPARED_REWORD);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(201);
    expect(responseBody(res).outcome).toBe('reworded');
  });

  test('creates and activates a new version with the reworded text', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    nockAnthropicMessage(REWORD_RESPONSE);
    mockPrepareImportedRecipeInput.mockResolvedValue({
      title: 'Test Recipe',
      description: 'Freshly worded description.',
      servings: 4,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      ingredients: [
        {
          sortOrder: 0,
          name: 'Flour',
          quantity: 2,
          unit: 'cups',
          notes: null,
          isOptional: false,
        },
      ],
      instructions: [{stepNumber: 1, body: 'Combine everything thoroughly.'}],
      tagIds: [],
    });
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/reword`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(201);
    expect(responseBody(res).outcome).toBe('reworded');
    expect(responseBody(res).versionId).toBe('version-uuid-2');
    // New version only — the stored version rows are never updated
    // in place, and the reworded version becomes the active one.
    expect(findCall('insert into recipe_versions')).toBeDefined();
    expect(findCall('update recipes set active_version_id')).toBeDefined();
  });
});

describe('POST /admin/data-quality/nutrition-matches (#1051)', () => {
  const NUTRITION_ID = '22222222-2222-4222-8222-222222222222';
  const CANDIDATE_ID = '33333333-3333-4333-8333-333333333333';

  test('confirm upgrades the estimate and reports the outcome', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post(`/api/admin/data-quality/nutrition-matches/${NUTRITION_ID}/confirm`)
      .set('Authorization', AUTH)
      .send({candidateId: CANDIDATE_ID});
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('nutrition-match-confirmed');
    expect(findCall("match_status = 'confirmed'")).toBeDefined();
  });

  test('confirm without a candidateId is a 400', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post(`/api/admin/data-quality/nutrition-matches/${NUTRITION_ID}/confirm`)
      .set('Authorization', AUTH)
      .send({});
    expect(res.status).toBe(400);
  });

  test('reject keeps the estimate and reports the outcome', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    const res = await request(getApp())
      .post(`/api/admin/data-quality/nutrition-matches/${NUTRITION_ID}/reject`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('nutrition-match-rejected');
    expect(findCall("match_status = 'auto'")).toBeDefined();
  });

  test('returns 403 for a non-admin caller', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow(), false);
    const res = await request(getApp())
      .post(`/api/admin/data-quality/nutrition-matches/${NUTRITION_ID}/reject`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(403);
  });
});
