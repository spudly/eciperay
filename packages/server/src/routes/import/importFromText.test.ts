import {jest} from '@jest/globals';
import type {QueryResult, QueryResultRow} from 'pg';
import request from 'supertest';

import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {
  anthropicCreateSpy,
  nockAnthropicMessage,
} from '../../test/mockNockAnthropic.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {mockBillingMetered, mockBillingPlan} from '../../test/mockBilling.js';
import {responseBody} from '../../test/responseBody.js';

import {duplicateRecipeBody} from './respondIfDuplicateImport.js';

const resolveImportedImageUrl = jest.fn<() => Promise<string | null>>();

jest.unstable_mockModule('../../lib/uploadRecipeImageServer.js', () => ({
  uploadRecipeImageBuffer: jest.fn(),
  resolveImportedImageUrl,
  fetchImageAsBase64: jest.fn(),
}));

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

const CLAUDE_RESPONSE = JSON.stringify({
  title: 'Pasted Pasta',
  description: 'A quick pasta dish.',
  servings: 4,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  sourceUrl: null,
  ingredients: [
    {
      sortOrder: 0,
      name: 'pasta',
      quantity: 200,
      unit: 'g',
      notes: null,
      isOptional: false,
    },
  ],
  instructions: [{stepNumber: 1, body: 'Boil pasta'}],
});

const mockSaveFlow = () => {
  mockBillingMetered(mockQuery, 'plus');
  mockQuery
    .mockResolvedValueOnce(makeQueryResult([]))
    // Duplicate check (#296): no candidates in the user's library.
    .mockResolvedValueOnce(makeQueryResult([]))
    .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
    .mockImplementation((async (sql, params) =>
      sql.startsWith('select id from ingredients')
        ? makeQueryResult(
            ((params?.[1] ?? []) as string[]).map(id => ({id}))
          )
        : makeQueryResult([makeRecipeDetailRow({title: 'Pasted Pasta'})])) as typeof mockQuery);
};

// An existing library recipe identical to what CLAUDE_RESPONSE parses to.
const DUPLICATE_CANDIDATE_ROW = {
  id: 'recipe-uuid-9',
  title: 'Pasted Pasta',
  ingredients: [
    {name: 'pasta', quantity: 200, unit: 'g', notes: null, isOptional: false},
  ],
};

describe('POST /recipes/import/text', () => {
  test('returns 201 RecipeDetail from plain text via Claude', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasted Pasta');
  });

  test('completes the import when a source-declared tag matches no existing tag (#1285 tranche 9)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    // The parsed recipe declares a 'weeknight' source tag; the tag
    // query in mockSaveFlow returns no tags, so the name is dropped
    // through the route's onDroppedSourceTagNames callback (collected
    // for the post-save drop log) and the import still completes.
    nockAnthropicMessage(
      JSON.stringify({
        ...JSON.parse(CLAUDE_RESPONSE),
        sourceTagNames: ['weeknight'],
      }),
    );
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasted Pasta');
    // No tag was linked: the only declared name matched nothing.
    const tagLinkCall = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipe_tags'),
    );
    expect(tagLinkCall).toBeUndefined();
  });

  test('persists sourceUrl with URL-import provenance when supplied (#1056)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer <redacted>')
      .send({
        text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.',
        sourceUrl: 'https://example.com/pasted-pasta',
      });
    expect(res.status).toBe(201);
    const provenanceCall = mockQuery.mock.calls.find(args =>
      args[0].includes('set provenance_source'),
    );
    expect(provenanceCall?.[1]?.slice(0, 4)).toEqual([
      'recipe-uuid-1',
      'import_url',
      'https://example.com/pasted-pasta',
      null,
    ]);
    // The version row itself carries the source link.
    const versionCall = mockQuery.mock.calls.find(
      args =>
        typeof args[0] === 'string' &&
        args[0].includes('insert into recipe_versions') &&
        Array.isArray(args[1]) &&
        args[1].includes('https://example.com/pasted-pasta'),
    );
    expect(versionCall).toBeDefined();
  });

  test('keeps bare import_text provenance when no sourceUrl is supplied (#1056)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer <redacted>')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
    expect(res.status).toBe(201);
    const provenanceCall = mockQuery.mock.calls.find(args =>
      args[0].includes('set provenance_source'),
    );
    expect(provenanceCall?.[1]?.slice(0, 4)).toEqual([
      'recipe-uuid-1',
      'import_text',
      null,
      null,
    ]);
  });

  test('assigns the DB garnish default to a quantity-less garnish line at import (#1384)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(
      JSON.stringify({
        ...JSON.parse(CLAUDE_RESPONSE),
        ingredients: [
          {
            sortOrder: 0,
            name: 'pasta',
            quantity: 200,
            unit: 'g',
            notes: null,
            isOptional: false,
          },
          {
            sortOrder: 1,
            name: 'lemon zest',
            quantity: null,
            unit: null,
            notes: 'for decoration',
            isOptional: false,
          },
          {
            sortOrder: 2,
            name: 'flour',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
        ],
      }),
    );
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      // #1384: the route loads the DB reference-weight store before
      // preparation because a quantity-less garnish line is present.
      .mockResolvedValueOnce(
        makeQueryResult([{lookup_key: 'zest', kind: 'garnish', grams: 2}]),
      )
      // Tag options for prepareImportedRecipeInput.
      .mockResolvedValueOnce(makeQueryResult([]))
      // Duplicate check (#296): no candidates in the user's library.
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id})),
            )
          : makeQueryResult([
              makeRecipeDetailRow({title: 'Pasted Pasta'}),
            ])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer <redacted>')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
    expect(res.status).toBe(201);
    const storeCall = mockQuery.mock.calls.find(args =>
      args[0].includes('count_item_reference_weights'),
    );
    expect(storeCall).toBeDefined();
    const ingredientCalls = mockQuery.mock.calls.filter(args =>
      args[0].includes('insert into ingredients'),
    );
    const zestCall = ingredientCalls.find(args => args[1]?.[2] === 'lemon zest');
    // quantity, unit, notes params: the marked standard default.
    expect(zestCall?.[1]?.[3]).toBe(2);
    expect(zestCall?.[1]?.[4]).toBe('g');
    expect(zestCall?.[1]?.[5]).toContain(
      'assumed quantity (garnish default)',
    );
    // The substantive quantity-less line stays quantity-less.
    const flourCall = ingredientCalls.find(args => args[1]?.[2] === 'flour');
    expect(flourCall?.[1]?.[3]).toBeNull();
  });

  test('returns 409 with the duplicate warning when the recipe already exists (#296)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([DUPLICATE_CANDIDATE_ROW]));
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
    expect(res.status).toBe(409);
    // The parse succeeded, so its AI call stays charged: no refund on the
    // duplicate path, or repeated duplicate imports would bypass the
    // monthly quota entirely (#296).
    const refundCall = mockQuery.mock.calls.find(args =>
      args[0].includes('update ai_usage'),
    );
    expect(refundCall).toBeUndefined();
    expect(responseBody(res).error).toBe('duplicate_recipe');
    expect(responseBody(res).duplicate).toEqual({
      recipeId: 'recipe-uuid-9',
      title: 'Pasted Pasta',
    });
    expect(responseBody(res).message).toContain('already exists in your library');
    // No second copy was saved.
    const insertCall = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipes'),
    );
    expect(insertCall).toBeUndefined();
  });

  test('imports anyway with allowDuplicate after the warning (#296)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    // The duplicate lookup is skipped entirely, so the mock sequence is
    // the plain save flow minus the candidate response.
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id}))
            )
          : makeQueryResult([makeRecipeDetailRow({title: 'Pasted Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({
        text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.',
        allowDuplicate: true,
      });
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasted Pasta');
  });

  test('refunds the AI quota and rethrows when Claude parsing fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingMetered(mockQuery, 'plus');
    // refundAiCall's UPDATE after the failed provider call.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));

    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

    expect(res.status).toBe(500);
    const refundCall = mockQuery.mock.calls.find(args =>
      args[0].includes('update ai_usage'),
    );
    expect(refundCall).toBeDefined();
  });

  test('rethrows unexpected errors from preparing the import input', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    // listTagOptionsForUser's query fails with a non-RecipeImportError.
    mockQuery.mockRejectedValueOnce(new Error('DB down'));

    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

    expect(res.status).toBe(500);
  });

  test('stores imported images in the bucket instead of external URLs', async () => {
    const bucketUrl =
      'https://storage.supabase.co/object/public/recipe-images/user-uuid-1/recipe-uuid-1';
    resolveImportedImageUrl.mockResolvedValueOnce(bucketUrl);
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id}))
            )
          : makeQueryResult([makeRecipeDetailRow({title: 'Pasted Pasta', image_url: bucketUrl})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({
        text: '<h1>Pasta</h1><img src="https://example.com/photo.jpg" /><p>Boil pasta.</p>',
      });
    expect(res.status).toBe(201);
    expect(responseBody(res).imageUrl).toBe(bucketUrl);
    expect(resolveImportedImageUrl).toHaveBeenCalledWith(
      'https://example.com/photo.jpg',
      'user-uuid-1',
      'recipe-uuid-1',
    );
  });

  test('strips HTML before sending to Claude', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({
        text: '<h1>Pasta</h1><p>Ingredients: 200g pasta</p><p>Boil pasta.</p>',
      });
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasted Pasta');
  });

  test('returns 400 when text is empty', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: ''});
    expect(res.status).toBe(400);
  });

  test('accepts bloated HTML when stripped text is within limits', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: `<div>${'<span>Pasta</span>'.repeat(20_000)}</div>`});
    expect(res.status).toBe(201);
  });

  test('returns 400 when HTML contains no recipe text', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: '<div><img src="https://example.com/photo.jpg" /></div>'});
    expect(res.status).toBe(400);
    expect(responseBody(res).error).toBe(
      "Sorry, we couldn't find recipe text in what you pasted.",
    );
  });

  test('returns 422 with a no-recipe message when the pasted text contains no recipe (#537)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    // Claude cannot extract a recipe from the pasted text, so its reply
    // fails recipe-schema validation (AiResponseParseError).
    nockAnthropicMessage('This text is not a recipe.');
    mockBillingMetered(mockQuery, 'plus');
    // One more response for refundAiCall's UPDATE on the failure path.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer <redacted>')
      .send({text: 'Just some prose with no recipe in it at all.'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error: "Sorry, we couldn't find a recipe in the text you pasted.",
    });
  });

  test('accepts pasted HTML with a large embedded base64 image', async () => {
    const bucketUrl =
      'https://storage.supabase.co/object/public/recipe-images/user-uuid-1/recipe-uuid-1';
    const dataUrl = `data:image/png;base64,${'A'.repeat(469_000)}`;
    resolveImportedImageUrl.mockResolvedValueOnce(bucketUrl);
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id}))
            )
          : makeQueryResult([makeRecipeDetailRow({title: 'Pasted Pasta', image_url: bucketUrl})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: `<h1>Pasta</h1><img src="${dataUrl}" /><p>Boil pasta.</p>`});
    expect(res.status).toBe(201);
    expect(responseBody(res).imageUrl).toBe(bucketUrl);
    expect(resolveImportedImageUrl).toHaveBeenCalledWith(
      dataUrl,
      'user-uuid-1',
      'recipe-uuid-1',
    );
  });

  test('returns 400 when stripped text exceeds the plain-text limit', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: 'a'.repeat(100_001)});
    expect(res.status).toBe(400);
    expect(responseBody(res).issues[0].path).toBe('text');
  });

  test('fails fast instead of hanging when the Claude parse never settles (#492)', async () => {
    process.env['IMPORT_TEXT_PARSE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingMetered(mockQuery, 'plus');
      // refundAiCall's UPDATE after the timed-out provider call.
      mockQuery.mockResolvedValueOnce(makeQueryResult([]));
      anthropicCreateSpy.mockImplementationOnce(
        () => new Promise<never>(() => { /* Never settles: the timeout path is under test. */ }) as never,
      );

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

      // A stage timeout is a retryable 504, not a generic 500.
      expect(res.status).toBe(504);
      const refundCall = mockQuery.mock.calls.find(args =>
        args[0].includes('update ai_usage'),
      );
      expect(refundCall).toBeDefined();
    } finally {
      delete process.env['IMPORT_TEXT_PARSE_TIMEOUT_MS'];
    }
  });

  test('still returns 201 without an image when image resolution never settles (#492)', async () => {
    process.env['IMPORT_TEXT_IMAGE_TIMEOUT_MS'] = '50';
    try {
      resolveImportedImageUrl.mockImplementationOnce(
        () => new Promise<never>(() => { /* Never settles: the timeout path is under test. */ }),
      );
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({
          text: '<h1>Pasta</h1><img src="https://example.com/photo.jpg" /><p>Boil pasta.</p>',
        });
      expect(res.status).toBe(201);
      expect(responseBody(res).title).toBe('Pasted Pasta');
      expect(responseBody(res).imageUrl ?? null).toBeNull();
    } finally {
      delete process.env['IMPORT_TEXT_IMAGE_TIMEOUT_MS'];
    }
  });

  test('ignores a non-numeric stage timeout override (#492)', async () => {
    process.env['IMPORT_TEXT_PARSE_TIMEOUT_MS'] = 'not-a-number';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
      expect(res.status).toBe(201);
    } finally {
      delete process.env['IMPORT_TEXT_PARSE_TIMEOUT_MS'];
    }
  });

  test('ignores a non-positive stage timeout override (#492)', async () => {
    process.env['IMPORT_TEXT_PARSE_TIMEOUT_MS'] = '0';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
      expect(res.status).toBe(201);
    } finally {
      delete process.env['IMPORT_TEXT_PARSE_TIMEOUT_MS'];
    }
  });

  test('returns 504 and refunds when preparation never settles (#492)', async () => {
    process.env['IMPORT_TEXT_PREPARE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockBillingMetered(mockQuery, 'plus');
      // Preparation's first step (listTagOptionsForUser) never settles.
      mockQuery.mockImplementationOnce(
        () => new Promise<never>(() => { /* Never settles: the timeout path is under test. */ }),
      );
      // refundAiCall's UPDATE after the timed-out preparation.
      mockQuery.mockResolvedValueOnce(makeQueryResult([]));

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

      expect(res.status).toBe(504);
      expect(responseBody(res).error).toContain('preparation timed out');
      const refundCall = mockQuery.mock.calls.find(args =>
        args[0].includes('update ai_usage'),
      );
      expect(refundCall).toBeDefined();
    } finally {
      delete process.env['IMPORT_TEXT_PREPARE_TIMEOUT_MS'];
    }
  });

  test('returns 201 when a timed-out save settles in the second window (#492)', async () => {
    process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'] = '100';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockBillingMetered(mockQuery, 'plus');
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([]))
        // Duplicate check (#296): no candidates in the user's library.
        .mockResolvedValueOnce(makeQueryResult([]))
        // The save's first query lands at ~150ms: past the first 100ms
        // window, inside the second (settlement) window.
        .mockImplementationOnce(
          async <T extends QueryResultRow>(): Promise<QueryResult<T>> => {
            await new Promise(resolve => { setTimeout(resolve, 150); });
            return makeQueryResult([
              {id: 'recipe-uuid-1'},
            ]) as unknown as QueryResult<T>;
          },
        )
        .mockImplementation((async (sql, params) =>
          sql.startsWith('select id from ingredients')
            ? makeQueryResult(
                ((params?.[1] ?? []) as string[]).map(id => ({id}))
              )
            : makeQueryResult([makeRecipeDetailRow({title: 'Pasted Pasta'})])) as typeof mockQuery);

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

      expect(res.status).toBe(201);
      expect(responseBody(res).title).toBe('Pasted Pasta');
    } finally {
      delete process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'];
    }
  });

  // Arms the save flow up to a first save query that never settles;
  // `lookup` queues the response for the post-timeout duplicate lookup.
  const mockUnsettledSaveFlow = (
    lookup: (mock: typeof mockQuery) => void,
  ) => {
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      // Duplicate check (#296): no candidates in the user's library.
      .mockResolvedValueOnce(makeQueryResult([]))
      // The save's first query never settles.
      .mockImplementationOnce(() => new Promise<never>(() => { /* Never settles: the timeout path is under test. */ }));
    lookup(mockQuery);
  };

  test('returns 409 when an unsettled save committed a duplicate (#492)', async () => {
    process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockUnsettledSaveFlow(mock =>
        mock.mockResolvedValueOnce(
          makeQueryResult([DUPLICATE_CANDIDATE_ROW]),
        ),
      );

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

      expect(res.status).toBe(409);
      expect(responseBody(res)).toEqual(duplicateRecipeBody({
        recipeId: 'recipe-uuid-9',
        title: 'Pasted Pasta',
      }));
    } finally {
      delete process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'];
    }
  });

  test('returns 504 when an unsettled save committed no duplicate (#492)', async () => {
    process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockUnsettledSaveFlow(mock =>
        mock.mockResolvedValueOnce(makeQueryResult([])),
      );

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

      expect(res.status).toBe(504);
      expect(responseBody(res).error).toContain('save timed out');
    } finally {
      delete process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'];
    }
  });

  test('returns 504 when the post-save-timeout duplicate lookup fails (#492)', async () => {
    process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockUnsettledSaveFlow(mock =>
        mock.mockRejectedValueOnce(new Error('DB down during lookup')),
      );

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

      expect(res.status).toBe(504);
      expect(responseBody(res).error).toContain('save timed out');
    } finally {
      delete process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'];
    }
  });

  test('skips the duplicate lookup after a save timeout when allowDuplicate is set (#492)', async () => {
    process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockBillingMetered(mockQuery, 'plus');
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([]))
        // No pre-save duplicate check with allowDuplicate, so the
        // save's first (never-settling) query is next.
        .mockImplementationOnce(() => new Promise<never>(() => { /* Never settles: the timeout path is under test. */ }));

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({
          text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.',
          allowDuplicate: true,
        });

      expect(res.status).toBe(504);
      // The candidate lookup (findDuplicateRecipe's SQL) never ran:
      // had it run, it would have found the pre-existing copy and the
      // route would have answered the 409 warning instead of 504.
      const lookupCall = mockQuery.mock.calls.find(args =>
        args[0].includes('recipe_versions rv on rv.id'),
      );
      expect(lookupCall).toBeUndefined();
    } finally {
      delete process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'];
    }
  });

  test('returns 504 and does not save when the pre-save duplicate lookup stalls and later finds a duplicate (#492)', async () => {
    process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockBillingMetered(mockQuery, 'plus');
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([]))
        // The duplicate lookup stalls past the bound, then finds a
        // duplicate: the route must already have answered 504, must
        // not have started the save, and the late result must not
        // write a 409 after that response.
        .mockImplementationOnce(
          async <T extends QueryResultRow>(): Promise<QueryResult<T>> => {
            await new Promise(resolve => { setTimeout(resolve, 100); });
            return makeQueryResult([
              DUPLICATE_CANDIDATE_ROW,
            ]) as unknown as QueryResult<T>;
          },
        );

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

      expect(res.status).toBe(504);
      expect(responseBody(res).error).toBe(
        'Duplicate lookup timed out — please retry',
      );
      const insertCall = mockQuery.mock.calls.find(args =>
        args[0].includes('insert into recipes'),
      );
      expect(insertCall).toBeUndefined();
    } finally {
      delete process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'];
    }
  });

  // Queues the full flow through the save's own detail query, leaving
  // the post-image DB work (setVersionImageUrl, then the refreshed
  // detail query) to be armed by each test.
  const mockFlowThroughSave = () => {
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      // Duplicate check (#296): no candidates in the user's library.
      .mockResolvedValueOnce(makeQueryResult([]))
      // Save: lineage, version, provenance update (#609), active
      // version, ingredients, the ingredient-existence lookup for the
      // deterministic links (#1078), instructions, then the save's
      // own detail query.
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockImplementationOnce(
        async <T extends QueryResultRow>(
          _sql: string,
          params?: unknown[],
        ): Promise<QueryResult<T>> => {
          const ids = (params?.[1] ?? []) as string[];
          return makeQueryResult(ids.map(id => ({id}))) as unknown as QueryResult<T>;
        },
      )
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([makeRecipeDetailRow({title: 'Pasted Pasta'})]),
      );
  };

  test('still returns 201 when the post-image image-url update never settles (#492)', async () => {
    process.env['IMPORT_TEXT_POST_IMAGE_TIMEOUT_MS'] = '50';
    try {
      const bucketUrl =
        'https://storage.supabase.co/object/public/recipe-images/user-uuid-1/recipe-uuid-1';
      resolveImportedImageUrl.mockResolvedValueOnce(bucketUrl);
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockFlowThroughSave();
      // setVersionImageUrl never settles.
      mockQuery.mockImplementationOnce(() => new Promise<never>(() => { /* Never settles: the timeout path is under test. */ }));

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({
          text: '<h1>Pasta</h1><img src="https://example.com/photo.jpg" /><p>Boil pasta.</p>',
        });

      // The recipe was already saved: a stalled post-image update
      // degrades to the saved detail without the image, never a 5xx.
      expect(res.status).toBe(201);
      expect(responseBody(res).title).toBe('Pasted Pasta');
      expect(responseBody(res).imageUrl ?? null).toBeNull();
    } finally {
      delete process.env['IMPORT_TEXT_POST_IMAGE_TIMEOUT_MS'];
    }
  });

  test('still returns 201 when the post-image detail refresh never settles (#492)', async () => {
    process.env['IMPORT_TEXT_POST_IMAGE_TIMEOUT_MS'] = '50';
    try {
      const bucketUrl =
        'https://storage.supabase.co/object/public/recipe-images/user-uuid-1/recipe-uuid-1';
      resolveImportedImageUrl.mockResolvedValueOnce(bucketUrl);
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockFlowThroughSave();
      mockQuery
        // setVersionImageUrl succeeds...
        .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-1'}]))
        // ...but the refreshed detail query never settles.
        .mockImplementationOnce(() => new Promise<never>(() => { /* Never settles: the timeout path is under test. */ }));

      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({
          text: '<h1>Pasta</h1><img src="https://example.com/photo.jpg" /><p>Boil pasta.</p>',
        });

      expect(res.status).toBe(201);
      expect(responseBody(res).title).toBe('Pasted Pasta');
      expect(responseBody(res).imageUrl ?? null).toBeNull();
    } finally {
      delete process.env['IMPORT_TEXT_POST_IMAGE_TIMEOUT_MS'];
    }
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .send({text: 'Some recipe'});
    expect(res.status).toBe(401);
  });

  test('returns 500 when save fails unexpectedly', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockQuery.mockReset();
    mockQuery.mockRejectedValue(new Error('db down'));
    const res = await request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer valid-token')
      .send({text: 'Pasta recipe'});
    expect(res.status).toBe(500);
  });
});

describe('POST /recipes/import/text non-timeout stage failures', () => {
  const postText = () =>
    request(getApp())
      .post('/api/recipes/import/text')
      .set('Authorization', 'Bearer <redacted>')
      .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});

  test('rethrows a non-timeout duplicate lookup failure as a 500', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      // listTagOptionsForUser
      .mockResolvedValueOnce(makeQueryResult([]))
      // findDuplicateRecipe's candidate lookup fails outright.
      .mockRejectedValueOnce(new Error('DB down during duplicate lookup'));

    const res = await postText();

    expect(res.status).toBe(500);
  });

  test('rethrows a non-timeout save failure as a 500', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      // No duplicate found.
      .mockResolvedValueOnce(makeQueryResult([]))
      // The save's first query fails outright.
      .mockRejectedValueOnce(new Error('DB down during save'));

    const res = await postText();

    expect(res.status).toBe(500);
  });

  test('rethrows a save failure that lands during the settlement window', async () => {
    process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'] = '50';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(CLAUDE_RESPONSE);
      mockBillingMetered(mockQuery, 'plus');
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([]))
        // The save's first query outlives the first timeout window, then
        // fails with a real error inside the settlement window.
        .mockImplementationOnce(async () => {
          await new Promise(resolve => {
            setTimeout(resolve, 75);
          });
          throw new Error('DB down during save settlement');
        });

      const res = await postText();

      expect(res.status).toBe(500);
    } finally {
      delete process.env['IMPORT_TEXT_SAVE_TIMEOUT_MS'];
    }
  });
});
