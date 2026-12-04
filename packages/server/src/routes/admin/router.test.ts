import {jest} from '@jest/globals';
import request from 'supertest';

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
const routeQueries = (detailRow: DetailRow | null, isAdmin = true) => {
  mockQuery.mockImplementation(((text: string) => {
    if (text.includes('is_admin')) {
      return Promise.resolve(makeQueryResult([{is_admin: isAdmin}]));
    }
    if (text.includes('owner_supabase_uid')) {
      return Promise.resolve(
        detailRow
          ? makeQueryResult([
              {
                owner_id: OWNER_ID,
                owner_email: 'owner@example.com',
                owner_supabase_uid: 'supabase-owner-1',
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
      return Promise.resolve(
        detailRow ? makeQueryResult([detailRow]) : makeQueryResult([]),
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
          {calls: 1, period_start: '2026-12-01', allowed: true},
        ]),
      );
    }
    if (text.includes('from ai_usage')) {
      return Promise.resolve(makeQueryResult([{calls: 0}]));
    }
    if (text.includes('max(version_number)')) {
      return Promise.resolve(makeQueryResult([{max: 1}]));
    }
    if (text.includes('insert into recipe_versions')) {
      return Promise.resolve(makeQueryResult([{id: 'version-uuid-2'}]));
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
});

describe('POST /admin/data-quality/:recipeId/link-ingredients', () => {
  test('runs the linking pass and persists the links', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(makeRecipeDetailRow());
    mockLinkIngredientsWithAi.mockResolvedValue({
      links: [
        {instructionId: 'instruction-uuid-1', ingredientIds: ['ingredient-uuid-1']},
      ],
      unreferencedIngredientIds: [],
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

  test('skips a recipe that is already linked', async () => {
    nockSupabaseGetUser('user-uuid-1');
    routeQueries(
      makeRecipeDetailRow({
        instructions: [
          makeInstruction({ingredientReferences: ['ingredient-uuid-1']}),
        ],
      }),
    );
    const res = await request(getApp())
      .post(`/api/admin/data-quality/${RECIPE_ID}/link-ingredients`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).outcome).toBe('skipped-already-linked');
    expect(mockLinkIngredientsWithAi).not.toHaveBeenCalled();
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
