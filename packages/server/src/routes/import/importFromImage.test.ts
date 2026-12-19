import nock from 'nock';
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

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

const RECIPE_JSON = JSON.stringify({
  title: 'Scanned Cake',
  description: null,
  servings: 8,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  sourceUrl: null,
  ingredients: [
    {
      sortOrder: 0,
      name: 'flour',
      quantity: 2,
      unit: 'cups',
      notes: null,
      isOptional: false,
    },
  ],
  instructions: [{stepNumber: 1, body: 'Mix'}],
});

describe('POST /recipes/import/image', () => {
  test('returns 201 RecipeDetail from image via Claude vision', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(RECIPE_JSON);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      // Duplicate check (#296): no candidates in the user's library.
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValue(
        makeQueryResult([
          makeRecipeDetailRow({title: 'Scanned Cake', servings: 8}),
        ]),
      );
    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .set('Authorization', 'Bearer valid-token')
      .send({imageBase64: 'base64encodedimage=='});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Scanned Cake');
    expect(responseBody(res).servings).toBe(8);
  });

  test('completes the import when a source-declared tag matches no existing tag (#1285 tranche 9)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    // The scanned recipe declares a 'weeknight' source tag; the tag
    // query below returns no tags, so the name is dropped through the
    // route's onDroppedSourceTagNames callback (collected for the
    // post-save drop log) and the import still completes.
    nockAnthropicMessage(
      JSON.stringify({
        ...JSON.parse(RECIPE_JSON),
        sourceTagNames: ['weeknight'],
      }),
    );
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      // Duplicate check (#296): no candidates in the user's library.
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockResolvedValue(
        makeQueryResult([
          makeRecipeDetailRow({title: 'Scanned Cake', servings: 8}),
        ]),
      );
    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .set('Authorization', 'Bearer valid-token')
      .send({imageBase64: 'base64encodedimage=='});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Scanned Cake');
    // No tag was linked: the only declared name matched nothing.
    const tagLinkCall = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipe_tags'),
    );
    expect(tagLinkCall).toBeUndefined();
  });

  test('returns 409 with the duplicate warning when the recipe already exists (#296)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(RECIPE_JSON);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'recipe-uuid-9',
            title: 'Scanned Cake',
            ingredients: [
              {
                name: 'flour',
                quantity: 2,
                unit: 'cups',
                notes: null,
                isOptional: false,
              },
            ],
          },
        ]),
      );
    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .set('Authorization', 'Bearer valid-token')
      .send({imageBase64: 'base64encodedimage=='});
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
      title: 'Scanned Cake',
    });
    expect(responseBody(res).message).toContain('already exists in your library');
  });

  test('refunds the AI quota and rethrows when Claude vision fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingMetered(mockQuery, 'plus');
    // refundAiCall's UPDATE after the failed provider call.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));

    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .set('Authorization', 'Bearer <redacted>')
      .send({imageBase64: 'base64encodedimage=='});

    expect(res.status).toBe(500);
    const refundCall = mockQuery.mock.calls.find(args =>
      args[0].includes('update ai_usage'),
    );
    expect(refundCall).toBeDefined();
  });

  test('returns 422 with a no-recipe message when the image contains no recipe (#537)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    // Claude cannot extract a recipe from the image, so its reply
    // fails recipe-schema validation (AiResponseParseError).
    nockAnthropicMessage('This image is not a recipe.');
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .set('Authorization', 'Bearer <redacted>')
      .send({imageBase64: 'base64encodedimage=='});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error: "Sorry, we couldn't find a recipe in that image.",
    });
  });

  test('returns 400 when imageBase64 is empty', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .set('Authorization', 'Bearer valid-token')
      .send({imageBase64: ''});
    expect(res.status).toBe(400);
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .send({imageBase64: 'x'});
    expect(res.status).toBe(401);
  });

  test('returns 500 when Claude returns non-text content', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://api.anthropic.com')
      .post('/v1/messages')
      .reply(200, {
        id: 'msg-test',
        type: 'message',
        role: 'assistant',
        content: [{type: 'tool_use', id: 'x', name: 'y', input: {}}],
        model: 'claude-3-opus-20240229',
        stop_reason: 'tool_use',
        usage: {input_tokens: 10, output_tokens: 5},
      });
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/image')
      .set('Authorization', 'Bearer valid-token')
      .send({imageBase64: 'abc123'});
    expect(res.status).toBe(500);
  });
});
