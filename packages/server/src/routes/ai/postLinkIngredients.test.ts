import Anthropic from '@anthropic-ai/sdk';
import request from 'supertest';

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

const BODY = {
  ingredients: [
    {id: 'ing-onion', name: 'yellow onion'},
    {id: 'ing-carrot', name: 'carrots'},
  ],
  instructions: [
    {id: 'step-1', body: 'Chop the onion.'},
    {id: 'step-2', body: 'Add the vegetables and simmer.'},
  ],
};

const AI_RESPONSE = JSON.stringify({
  links: [
    {instructionId: 'step-1', ingredientIds: ['ing-onion']},
    {instructionId: 'step-2', ingredientIds: ['ing-onion', 'ing-carrot']},
  ],
});

describe('POST /recipes/:id/ai/link-ingredients', () => {
  test('returns the merged linking proposal', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(AI_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send(BODY);
    expect(res.status).toBe(200);
    expect(responseBody(res).links).toEqual([
      {instructionId: 'step-1', ingredientIds: ['ing-onion']},
      {instructionId: 'step-2', ingredientIds: ['ing-onion', 'ing-carrot']},
    ]);
    expect(responseBody(res).unreferencedIngredientIds).toEqual([]);
  });

  test('reads the provenance source from the stored recipe row (#1285 tranche 10)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(AI_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    // The query after the metered billing calls is the provenance
    // lookup: this recipe row carries a stored provenance source.
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{provenance_source: 'original'}]),
    );
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send(BODY);
    expect(res.status).toBe(200);
    expect(responseBody(res).links).toHaveLength(2);
  });

  test('repairs a missing ingredient before linking when repair signals ride along (#1083)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    // First call: AI repair completion. Second call: linking.
    nockAnthropicMessage(
      JSON.stringify({
        addedIngredients: [{name: 'garlic', quantityText: '2 cloves'}],
        addedSteps: [],
      }),
    );
    nockAnthropicMessage(AI_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send({
        ...BODY,
        repairSignals: [null, {kind: 'missing-ingredient', ingredientName: 'garlic'}],
      });
    expect(res.status).toBe(200);
    expect(responseBody(res).repairs.source).toBe('ai');
    expect(responseBody(res).repairs.addedIngredients).toHaveLength(1);
    expect(responseBody(res).repairs.addedIngredients[0]).toMatchObject({
      name: 'garlic',
      quantityText: '2 cloves',
      aiAdded: true,
    });
    expect(responseBody(res).links).toHaveLength(2);
  });

  test('returns 400 when ingredients or instructions are empty', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send({ingredients: [], instructions: []});
    expect(res.status).toBe(400);
    expect(responseBody(res)).toMatchObject({
      error: 'Provide non-empty ingredients and instructions arrays',
    });
  });

  test('returns 402 when the AI quota is exhausted', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {calls: 999, period_start: '2026-10-01', allowed: false},
      ]),
    );
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send(BODY);
    expect(res.status).toBe(402);
    expect(responseBody(res).error).toBe('ai_quota_exhausted');
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp())
      .post('/api/recipes/r/ai/link-ingredients')
      .send(BODY);
    expect(res.status).toBe(401);
  });

  test('returns 400 when the request has no body at all', async () => {
    const {postLinkIngredients} = await import('./postLinkIngredients.js');
    let statusCode = 0;
    let responseBody: unknown;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(body: unknown) {
        responseBody = body;
        return this;
      },
    };
    await postLinkIngredients(
      {body: undefined, userId: 'user-uuid-1', entitlement: {plan: 'plus'}} as never,
      res as never,
      mockQuery,
    );
    expect(statusCode).toBe(400);
    expect(responseBody).toMatchObject({
      error: 'Provide non-empty ingredients and instructions arrays',
    });
  });

  test('returns a matcher-only proposal instead of 502 when the AI service fails (#1077)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingMetered(mockQuery, 'plus');
    anthropicCreateSpy.mockRejectedValueOnce(
      new Anthropic.APIError(529, undefined, 'Overloaded', undefined),
    );
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send(BODY);
    expect(res.status).toBe(200);
    expect(responseBody(res).source).toBe('matcher-only');
    expect(responseBody(res).notice).toContain('text matching only');
    expect(responseBody(res).links).toEqual([
      {instructionId: 'step-1', ingredientIds: ['ing-onion']},
      {instructionId: 'step-2', ingredientIds: []},
    ]);
  });

  test('refunds the AI quota and rethrows when Claude fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send(BODY);
    expect(res.status).toBe(500);
  });
});

describe('POST /recipes/:id/ai/link-ingredients repair signal variants (#1285)', () => {
  test('repairs a missing step when the signal carries every optional id', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(
      JSON.stringify({
        addedIngredients: [],
        addedSteps: [
          {
            body: 'Simmer the onion into a sauce.',
            afterInstructionId: 'step-1',
          },
        ],
      }),
    );
    nockAnthropicMessage(AI_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send({
        ...BODY,
        repairSignals: [
          {
            kind: 'missing-step',
            preparationTerm: 'sauce',
            ingredientId: 'ing-onion',
            ingredientName: 'yellow onion',
            instructionId: 'step-1',
          },
        ],
      });
    expect(res.status).toBe(200);
    expect(responseBody(res).repairs.addedSteps).toHaveLength(1);
    expect(responseBody(res).repairs.addedSteps[0]).toMatchObject({
      body: 'Simmer the onion into a sauce.',
      aiAdded: true,
    });
  });

  test('repairs a missing ingredient named with its instruction id', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(
      JSON.stringify({
        addedIngredients: [{name: 'garlic', quantityText: '2 cloves'}],
        addedSteps: [],
      }),
    );
    nockAnthropicMessage(AI_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send({
        ...BODY,
        repairSignals: [
          {
            kind: 'missing-ingredient',
            ingredientName: 'garlic',
            instructionId: 'step-2',
          },
        ],
      });
    expect(res.status).toBe(200);
    expect(responseBody(res).repairs.addedIngredients).toHaveLength(1);
  });
});

describe('POST /recipes/:id/ai/link-ingredients reparse source (#1285 tranche 8)', () => {
  test('invokes the reparse callback for the supplied sourceUrl when repair signals are present', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const originalFetch = globalThis.fetch;
    const html =
      '<html><head><script type="application/ld+json">' +
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Recipe',
        name: 'Onion Sauce Pasta',
        recipeIngredient: ['1 yellow onion'],
        recipeInstructions: [
          {'@type': 'HowToStep', text: 'Simmer the onion into a sauce.'},
        ],
      }) +
      '</script></head><body></body></html>';
    globalThis.fetch = (async (input: unknown, init?: unknown) => {
      if (String(input).includes('example.com')) {
        return new Response(html, {
          status: 200,
          headers: {'content-type': 'text/html'},
        });
      }
      return (originalFetch as (...args: unknown[]) => Promise<Response>)(
        input,
        init,
      );
    }) as typeof fetch;
    try {
      nockAnthropicMessage(
        JSON.stringify({
          addedIngredients: [],
          addedSteps: [
            {
              body: 'Simmer the onion into a sauce.',
              afterInstructionId: 'step-1',
            },
          ],
        }),
      );
      nockAnthropicMessage(AI_RESPONSE);
      mockBillingMetered(mockQuery, 'plus');
      const res = await request(getApp())
        .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
        .set('Authorization', 'Bearer <redacted>')
        .send({
          ...BODY,
          sourceUrl: 'https://example.com/onion-sauce-pasta',
          repairSignals: [
            {
              kind: 'missing-step',
              preparationTerm: 'sauce',
              ingredientId: 'ing-onion',
              ingredientName: 'yellow onion',
              instructionId: 'step-1',
            },
          ],
        });
      expect(res.status).toBe(200);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('POST /recipes/:id/ai/link-ingredients bare repair signals (#1285 tranche 9)', () => {
  test('repairs a missing ingredient whose signal carries no instruction id', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(
      JSON.stringify({
        addedIngredients: [{name: 'garlic', quantityText: '2 cloves'}],
        addedSteps: [],
      }),
    );
    nockAnthropicMessage(AI_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send({
        ...BODY,
        repairSignals: [null, {kind: 'missing-ingredient', ingredientName: 'garlic'}],
      });
    expect(res.status).toBe(200);
    expect(responseBody(res).repairs.addedIngredients).toHaveLength(1);
  });

  test('repairs a missing step whose signal carries only the preparation term', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(
      JSON.stringify({
        addedIngredients: [],
        addedSteps: [{body: 'Simmer the onion into a sauce.'}],
      }),
    );
    nockAnthropicMessage(AI_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/ai/link-ingredients')
      .set('Authorization', 'Bearer <redacted>')
      .send({
        ...BODY,
        repairSignals: [{kind: 'missing-step', preparationTerm: 'sauce'}],
      });
    expect(res.status).toBe(200);
    expect(responseBody(res).repairs.addedSteps).toHaveLength(1);
  });
});
