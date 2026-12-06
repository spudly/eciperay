import {jest} from '@jest/globals';
import type {Response} from 'express';
import request from 'supertest';

import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {makeIngredient} from '../../test/fixtures/ingredient.js';
import {makeInstruction} from '../../test/fixtures/instruction.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {makeVersionDetailRow} from '../../test/fixtures/versionRow.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {
  anthropicCreateSpy,
  nockAnthropicMessage,
} from '../../test/mockNockAnthropic.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {mockBillingPlan} from '../../test/mockBilling.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

// #460 tranche 1: the former qualifier-segment files for this route
// (tweakAiSessions.implementParseError / .importError / .rethrow)
// are merged below. They mocked prepareImportedRecipeInput (two
// scenarios) and validate (one scenario), so the merges sit behind
// per-describe mutable mock factories: each factory delegates to a
// jest.fn whose implementation a describe installs in beforeEach;
// the default implementation (installed by the root beforeEach) is
// the real module, loaded before the mocks were registered.
const actualPrepareModule =
  await import('../../lib/prepareImportedRecipeInput.js');
const actualValidateModule = await import('../../lib/validate.js');

type ServerLogAttributes = Record<string, string | number | boolean>;
const mockServerLog =
  jest.fn<
    (level: string, message: string, attributes?: ServerLogAttributes) => void
  >();

jest.unstable_mockModule('../../lib/posthogLogs.js', () => ({
  initPostHogLogs: () => { /* Log pipeline is not under test here. */ },
  serverLog: mockServerLog,
  shutdownPostHogLogs: () => Promise.resolve(),
}));

const mockPrepareImportedRecipeInput =
  jest.fn<typeof actualPrepareModule.prepareImportedRecipeInput>();
const mockValidate = jest.fn<typeof actualValidateModule.validate>();
const mockParseAiJson = jest.fn<typeof actualValidateModule.parseAiJson>();
const mockExtractJsonFromAiText =
  jest.fn<typeof actualValidateModule.extractJsonFromAiText>();

jest.unstable_mockModule('../../lib/prepareImportedRecipeInput.js', () => ({
  prepareImportedRecipeInput: (
    ...args: Parameters<typeof actualPrepareModule.prepareImportedRecipeInput>
  ) => mockPrepareImportedRecipeInput(...args),
}));

jest.unstable_mockModule('../../lib/validate.js', () => ({
  validate: (...args: Parameters<typeof actualValidateModule.validate>) =>
    mockValidate(...args),
  parseAiJson: (...args: Parameters<typeof actualValidateModule.parseAiJson>) =>
    mockParseAiJson(...args),
  extractJsonFromAiText: (
    ...args: Parameters<typeof actualValidateModule.extractJsonFromAiText>
  ) => mockExtractJsonFromAiText(...args),
  AiResponseParseError: actualValidateModule.AiResponseParseError,
}));

const {implementTweakAiSession} = await import('./tweakAiSessions.js');

// Default: every mocked module behaves as the real implementation.
// Qualifier describes override only the factories they exercise.
beforeEach(() => {
  mockPrepareImportedRecipeInput.mockImplementation(
    actualPrepareModule.prepareImportedRecipeInput,
  );
  mockValidate.mockImplementation(actualValidateModule.validate);
  mockParseAiJson.mockImplementation(actualValidateModule.parseAiJson);
  mockExtractJsonFromAiText.mockImplementation(
    actualValidateModule.extractJsonFromAiText,
  );
});

const makeRes = () => {
  const res = {
    statusCode: 200,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json: jest.fn(),
  };
  return res as unknown as Response & {statusCode: number; json: jest.Mock};
};

const SESSION_ID = 'session-uuid-1';
const PROMPT = 'make this pasta creamier and easier to follow';
const PLAN_TEXT = 'Add heavy cream and simplify the steps.';
const REFINED_REPLY = 'Use double cream and reduce to three steps.';
const FOLLOW_UP = 'Can you use double cream instead?';

const IMPLEMENT_JSON = JSON.stringify({
  title: 'Improved Pasta',
  description: 'A creamy pasta dish.',
  servings: 4,
  prepTimeMin: 10,
  cookTimeMin: 20,
  totalTimeMin: null,
  ingredients: [
    {
      sortOrder: 0,
      name: 'pasta',
      quantity: 400,
      unit: 'g',
      notes: null,
      isOptional: false,
    },
  ],
  instructions: [{stepNumber: 1, body: 'Cook pasta with cream'}],
});

const makeProposedRecipe = (): Record<string, unknown> => ({
  ...(JSON.parse(IMPLEMENT_JSON) as Record<string, unknown>),
  tagIds: [],
  imageUrl: null,
  sourceUrl: null,
});

type SessionRow = {
  id: string;
  recipe_id: string;
  user_id: string;
  phase: string;
  messages: {role: string; content: string}[];
  approved_plan: string | null;
  proposed_recipe: Record<string, unknown> | null;
  parent_version_id: string;
  change_summary: string | null;
  created_at: string;
  updated_at: string;
};

const makeSessionRow = (overrides: Partial<SessionRow> = {}): SessionRow => ({
  id: SESSION_ID,
  recipe_id: 'recipe-uuid-1',
  user_id: 'user-uuid-1',
  phase: 'planning',
  messages: [
    {role: 'user', content: PROMPT},
    {role: 'assistant', content: PLAN_TEXT},
  ],
  approved_plan: null,
  proposed_recipe: null,
  parent_version_id: 'version-uuid-1',
  change_summary: null,
  created_at: '2024-01-01T00:00:00.000Z',
  updated_at: '2024-01-01T00:00:00.000Z',
  ...overrides,
});

const mockLoadContext = () => {
  mockQuery
    .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
    .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
    .mockResolvedValueOnce(makeQueryResult([]));
};

const setupSessionFlowMocks = () => {
  let sessionState = makeSessionRow();

  mockQuery.mockImplementation(((sql: string, params?: unknown[]) => {
    if (sql.includes('from subscriptions')) {
      return Promise.resolve(
        makeQueryResult([{plan: 'plus', status: 'active'}]),
      );
    }
    if (sql.includes('insert into ai_usage')) {
      return Promise.resolve(
        makeQueryResult([
          {calls: 1, period_start: '2026-10-01', allowed: true},
        ]),
      );
    }
    if (sql.includes('from ai_usage')) {
      return Promise.resolve(makeQueryResult([{calls: 0}]));
    }
    if (sql.includes('from recipes r')) {
      return Promise.resolve(makeQueryResult([makeRecipeDetailRow()]));
    }
    if (sql.includes('cook_log_count')) {
      return Promise.resolve(makeQueryResult([makeVersionDetailRow()]));
    }
    if (sql.includes('from cook_logs cl')) {
      return Promise.resolve(makeQueryResult([]));
    }
    if (sql.includes('from tags')) {
      return Promise.resolve(makeQueryResult([]));
    }
    if (sql.includes('insert into ai_tweak_sessions')) {
      sessionState = makeSessionRow();
      return Promise.resolve(makeQueryResult([sessionState]));
    }
    if (sql.includes('from ai_tweak_sessions')) {
      return Promise.resolve(makeQueryResult([sessionState]));
    }
    if (sql.includes('update ai_tweak_sessions')) {
      const phase = params?.[3];
      const messagesJson = params?.[4];
      const approvedPlan = params?.[5];
      const proposedRecipeJson = params?.[6];
      const changeSummary = params?.[7];
      sessionState = {
        ...sessionState,
        phase: typeof phase === 'string' ? phase : sessionState.phase,
        messages: messagesJson
          ? (JSON.parse(messagesJson as string) as SessionRow['messages'])
          : sessionState.messages,
        approved_plan:
          approvedPlan === undefined
            ? sessionState.approved_plan
            : (approvedPlan as string | null),
        proposed_recipe: proposedRecipeJson
          ? (JSON.parse(proposedRecipeJson as string) as Record<
              string,
              unknown
            >)
          : sessionState.proposed_recipe,
        change_summary:
          changeSummary === undefined
            ? sessionState.change_summary
            : (changeSummary as string | null),
      };
      return Promise.resolve(makeQueryResult([sessionState]));
    }
    if (sql.includes('max(version_number)')) {
      return Promise.resolve(makeQueryResult([{max: 1}]));
    }
    if (sql.includes('insert into recipe_versions')) {
      return Promise.resolve(makeQueryResult([{id: 'version-uuid-2'}]));
    }
    if (sql.includes('update recipes set active_version_id')) {
      return Promise.resolve(makeQueryResult([]));
    }
    return Promise.resolve(makeQueryResult([]));
  }) as typeof mockQuery);

  return {
    getSession: () => sessionState,
    setSession: (next: SessionRow) => {
      sessionState = next;
    },
  };
};

describe('POST /recipes/:id/tweak-ai-sessions', () => {
  test('returns 201 with new session and plan', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(PLAN_TEXT);
    mockBillingPlan(mockQuery, 'plus');
    mockLoadContext();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{calls: 1, period_start: '2026-10-01', allowed: true}]),
    );
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([makeSessionRow({messages: []})]),
    );

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .set('Authorization', 'Bearer valid-token')
      .send({prompt: PROMPT});

    expect(res.status).toBe(201);
    expect(responseBody(res).plan).toBe(PLAN_TEXT);
    expect(responseBody(res).session.phase).toBe('planning');
  });

  test('returns 400 when prompt is too short', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .set('Authorization', 'Bearer valid-token')
      .send({prompt: 'short'});
    expect(res.status).toBe(400);
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .send({prompt: PROMPT});
    expect(res.status).toBe(401);
  });

  test('returns 404 when recipe is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post('/api/recipes/missing-id/tweak-ai-sessions')
      .set('Authorization', 'Bearer valid-token')
      .send({prompt: PROMPT});

    expect(res.status).toBe(404);
  });

  test('returns 404 when active version is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .set('Authorization', 'Bearer valid-token')
      .send({prompt: PROMPT});

    expect(res.status).toBe(404);
    expect(responseBody(res).error).toBe('Active version not found');
  });

  test('returns 502 when AI planning fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockLoadContext();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{calls: 1, period_start: '2026-10-01', allowed: true}]),
    );
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .set('Authorization', 'Bearer valid-token')
      .send({prompt: PROMPT});

    expect(res.status).toBe(502);
    expect(responseBody(res).error).toBe('AI planning failed');
  });

  test('returns 502 when Claude returns non-text content', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockLoadContext();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{calls: 1, period_start: '2026-10-01', allowed: true}]),
    );
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockResolvedValueOnce({
      id: 'msg-test',
      type: 'message',
      role: 'assistant',
      content: [{type: 'tool_use', id: 'tool-1', name: 'x', input: {}}],
      model: 'claude-haiku-4-5',
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: {input_tokens: 10, output_tokens: 10},
    } as never);

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .set('Authorization', 'Bearer valid-token')
      .send({prompt: PROMPT});

    expect(res.status).toBe(502);
  });
});

describe('GET /recipes/:id/tweak-ai-sessions/:sessionId', () => {
  test('returns 200 with session', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([makeSessionRow()]));

    const res = await request(getApp())
      .get(`/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res).session.id).toBe(SESSION_ID);
  });

  test('returns 404 when session is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .get('/api/recipes/recipe-uuid-1/tweak-ai-sessions/missing')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });
});

describe('POST /recipes/:id/tweak-ai-sessions/:sessionId/messages', () => {
  test('returns 400 when content is empty', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer valid-token')
      .send({content: '   '});
    expect(res.status).toBe(400);
  });

  test('returns 404 when recipe context cannot be loaded', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer valid-token')
      .send({content: FOLLOW_UP});

    expect(res.status).toBe(404);
  });

  test('returns 200 with assistant reply', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    nockAnthropicMessage(REFINED_REPLY);
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {calls: 1, period_start: '2026-10-01', allowed: true},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer valid-token')
      .send({content: FOLLOW_UP});

    expect(res.status).toBe(200);
    expect(responseBody(res).reply).toBe(REFINED_REPLY);
  });

  test('returns 404 when session is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer valid-token')
      .send({content: FOLLOW_UP});

    expect(res.status).toBe(404);
  });

  test('returns 409 when session is not in planning phase', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([makeSessionRow({phase: 'plan_approved'})]),
    );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer valid-token')
      .send({content: FOLLOW_UP});

    expect(res.status).toBe(409);
  });

  test('returns 502 when AI planning fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {calls: 1, period_start: '2026-10-01', allowed: true},
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer valid-token')
      .send({content: FOLLOW_UP});

    expect(res.status).toBe(502);
  });
});

describe('POST /recipes/:id/tweak-ai-sessions/:sessionId/approve-plan', () => {
  test('returns 200 with preview_ready session and preview recipe', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(IMPLEMENT_JSON);
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          makeSessionRow({
            phase: 'preview_ready',
            approved_plan: PLAN_TEXT,
            proposed_recipe: JSON.parse(IMPLEMENT_JSON) as Record<string, unknown>,
          }),
        ]),
      );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res).session.phase).toBe('preview_ready');
    expect(responseBody(res).preview.title).toBe('Improved Pasta');
    expect(responseBody(res).changeSummary).toContain('Tweak');
  });

  test('returns 404 when session is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });

  test('returns 409 when plan is already approved', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([makeSessionRow({phase: 'plan_approved'})]),
    );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(409);
  });

  test('returns 422 when there is no assistant plan', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        makeSessionRow({messages: [{role: 'user', content: PROMPT}]}),
      ]),
    );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(422);
    expect(responseBody(res).error).toBe('No plan to approve');
  });

  test('returns 502 when implementation fails during approve', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(502);
    expect(responseBody(res).error).toBe('AI implementation failed');
  });
});

describe('POST /recipes/:id/tweak-ai-sessions/:sessionId/implement', () => {
  const approvedSession = () =>
    makeSessionRow({phase: 'plan_approved', approved_plan: PLAN_TEXT});

  test('returns 200 with preview recipe', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(IMPLEMENT_JSON);
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          makeSessionRow({
            phase: 'preview_ready',
            approved_plan: PLAN_TEXT,
            proposed_recipe: JSON.parse(IMPLEMENT_JSON) as Record<string, unknown>,
          }),
        ]),
      );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res).preview.title).toBe('Improved Pasta');
    expect(responseBody(res).session.phase).toBe('preview_ready');
  });

  test('returns 404 when session is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });

  test('returns 409 when plan is not approved', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([makeSessionRow()]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(409);
  });

  test('returns 422 when approved plan is missing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        makeSessionRow({phase: 'plan_approved', approved_plan: null}),
      ]),
    );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(422);
  });

  test('returns 502 when AI JSON is invalid', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage('not valid recipe json');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(502);
  });

  test('returns 502 when AI implementation fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(502);
  });

  test('returns 404 when recipe context cannot be loaded', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });
});

describe('POST /recipes/:id/tweak-ai-sessions/:sessionId/create-version', () => {
  const previewSession = () =>
    makeSessionRow({
      phase: 'preview_ready',
      approved_plan: PLAN_TEXT,
      proposed_recipe: makeProposedRecipe(),
    });

  test('returns 201 with created version', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([previewSession()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          makeVersionDetailRow({
            id: 'version-uuid-2',
            version_id: 'version-uuid-2',
            version_number: 2,
            title: 'Improved Pasta',
          }),
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([previewSession()]))
      .mockResolvedValueOnce(
        makeQueryResult([makeSessionRow({phase: 'completed'})]),
      );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(201);
    expect(responseBody(res).versionId).toBe('version-uuid-2');
    expect(responseBody(res).session.phase).toBe('completed');
  });

  test('uses default change summary when approved plan is missing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([
          makeSessionRow({
            phase: 'preview_ready',
            approved_plan: null,
            proposed_recipe: makeProposedRecipe(),
          }),
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          makeVersionDetailRow({
            id: 'version-uuid-2',
            version_id: 'version-uuid-2',
            version_number: 2,
          }),
        ]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([
          makeSessionRow({
            phase: 'preview_ready',
            approved_plan: null,
            proposed_recipe: makeProposedRecipe(),
          }),
        ]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([makeSessionRow({phase: 'completed'})]),
      );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(201);
  });

  test('returns 404 when session is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });

  test('returns 409 when preview is not ready', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([makeSessionRow()]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(409);
  });

  test('returns 404 when recipe is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([previewSession()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });

  test('returns 500 when created version cannot be fetched', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([previewSession()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'version-uuid-2'}]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValue(mockQueryResultEmpty());

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(500);
  });

  test('returns 500 when version insert returns no id', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([previewSession()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([{max: 1}]))
      .mockResolvedValueOnce(makeQueryResult([]));

    await expect(
      request(getApp())
        .post(
          `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
        )
        .set('Authorization', 'Bearer valid-token'),
    ).resolves.toMatchObject({status: 500});
  });
});

const mockQueryResultEmpty = () => makeQueryResult([]);

describe('POST /recipes/:id/tweak-ai-sessions/:sessionId/cancel', () => {
  test('returns 200 with cancelled session', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(
        makeQueryResult([makeSessionRow({phase: 'cancelled'})]),
      );

    const res = await request(getApp())
      .post(`/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/cancel`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res).session.phase).toBe('cancelled');
  });

  test('preserves existing proposed recipe when cancelling preview', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const preview = previewSessionRow();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([preview]))
      .mockResolvedValueOnce(makeQueryResult([preview]))
      .mockResolvedValueOnce(
        makeQueryResult([{...preview, phase: 'cancelled'}]),
      );

    const res = await request(getApp())
      .post(`/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/cancel`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res).session.proposedRecipe).toBeTruthy();
  });

  test('returns 404 when session is not found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .post(`/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/cancel`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(404);
  });

  test('returns 409 when session is already completed', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([makeSessionRow({phase: 'completed'})]),
    );

    const res = await request(getApp())
      .post(`/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/cancel`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(409);
  });

  test('returns 409 when session is already cancelled', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([makeSessionRow({phase: 'cancelled'})]),
    );

    const res = await request(getApp())
      .post(`/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/cancel`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(409);
  });
});

const previewSessionRow = () =>
  makeSessionRow({
    phase: 'preview_ready',
    approved_plan: PLAN_TEXT,
    proposed_recipe: makeProposedRecipe(),
  });

describe('tweak AI session full conversational flow', () => {
  test('creates session, refines plan, approves with preview, and saves version', async () => {
    setupSessionFlowMocks();
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(PLAN_TEXT);
    nockAnthropicMessage(REFINED_REPLY);
    nockAnthropicMessage(IMPLEMENT_JSON);

    const createRes = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .set('Authorization', 'Bearer valid-token')
      .send({prompt: PROMPT});
    expect(createRes.status).toBe(201);

    nockSupabaseGetUser('user-uuid-1');
    const getRes = await request(getApp())
      .get(`/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}`)
      .set('Authorization', 'Bearer valid-token');
    expect(getRes.status).toBe(200);

    nockSupabaseGetUser('user-uuid-1');
    const messageRes = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer valid-token')
      .send({content: FOLLOW_UP});
    expect(messageRes.status).toBe(200);

    nockSupabaseGetUser('user-uuid-1');
    const approveRes = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');
    expect(approveRes.status).toBe(200);
    expect(responseBody(approveRes).session.phase).toBe('preview_ready');
    expect(responseBody(approveRes).preview.title).toBe('Improved Pasta');

    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('from ai_tweak_sessions')) {
        return Promise.resolve(
          makeQueryResult([
            makeSessionRow({
              phase: 'preview_ready',
              approved_plan: PLAN_TEXT,
              proposed_recipe: makeProposedRecipe(),
            }),
          ]),
        );
      }
      if (sql.includes('from recipes r')) {
        return Promise.resolve(makeQueryResult([makeRecipeDetailRow()]));
      }
      if (sql.includes('cook_log_count')) {
        return Promise.resolve(
          makeQueryResult([
            makeVersionDetailRow({
              id: 'version-uuid-2',
              version_id: 'version-uuid-2',
              version_number: 2,
              title: 'Improved Pasta',
            }),
          ]),
        );
      }
      if (sql.includes('max(version_number)')) {
        return Promise.resolve(makeQueryResult([{max: 1}]));
      }
      if (sql.includes('insert into recipe_versions')) {
        return Promise.resolve(makeQueryResult([{id: 'version-uuid-2'}]));
      }
      if (sql.includes('update ai_tweak_sessions')) {
        return Promise.resolve(
          makeQueryResult([makeSessionRow({phase: 'completed'})]),
        );
      }
      return Promise.resolve(makeQueryResult([]));
    }) as typeof mockQuery);

    nockSupabaseGetUser('user-uuid-1');
    const saveRes = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/create-version`,
      )
      .set('Authorization', 'Bearer valid-token');
    expect(saveRes.status).toBe(201);
    expect(responseBody(saveRes).versionId).toBe('version-uuid-2');
  });
});

describe('AI quota 402s', () => {
  test('POST /tweak-ai-sessions 402s when quota is exhausted', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, null);
    mockLoadContext();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {calls: 999, period_start: '2026-10-01', allowed: false},
      ]),
    );

    const res = await request(getApp())
      .post('/api/recipes/recipe-uuid-1/tweak-ai-sessions')
      .set('Authorization', 'Bearer test-token')
      .send({prompt: PROMPT});

    expect(res.status).toBe(402);
    expect(responseBody(res).error).toBe('ai_quota_exhausted');
  });

  test('POST /tweak-ai-sessions/:id/messages 402s when quota is exhausted', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, null);
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {calls: 999, period_start: '2026-10-01', allowed: false},
        ]),
      );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/messages`,
      )
      .set('Authorization', 'Bearer test-token')
      .send({content: 'Make it creamier please'});

    expect(res.status).toBe(402);
    expect(responseBody(res).error).toBe('ai_quota_exhausted');
  });
});

// Former tweakAiSessions.importError.test.ts.
const approvedSession = () => ({
  id: SESSION_ID,
  recipe_id: 'recipe-uuid-1',
  user_id: 'user-uuid-1',
  phase: 'plan_approved',
  messages: [
    {role: 'user', content: 'make this pasta creamier and easier to follow'},
    {role: 'assistant', content: PLAN_TEXT},
  ],
  approved_plan: PLAN_TEXT,
  proposed_recipe: null,
  parent_version_id: 'version-uuid-1',
  change_summary: null,
  created_at: '2024-01-01T00:00:00.000Z',
  updated_at: '2024-01-01T00:00:00.000Z',
});

describe('POST /recipes/:id/tweak-ai-sessions/:sessionId/implement import errors', () => {
  beforeEach(() => {
    mockPrepareImportedRecipeInput.mockImplementation(() => {
      return Promise.reject( new RecipeImportError('servings is required'));
    });
  });

  test('returns 422 when prepareImportedRecipeInput fails', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(IMPLEMENT_JSON);
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([approvedSession()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(422);
    expect(responseBody(res).error).toBe('servings is required');
  });
});

// Former tweakAiSessions.rethrow.test.ts.
describe('POST /recipes/:id/tweak-ai-sessions/:sessionId/implement unexpected errors', () => {
  beforeEach(() => {
    mockPrepareImportedRecipeInput.mockImplementation(() => {
      return Promise.reject( new Error('unexpected'));
    });
  });

  test('rethrows unexpected prepareImportedRecipeInput errors', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(IMPLEMENT_JSON);
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: SESSION_ID,
            recipe_id: 'recipe-uuid-1',
            user_id: 'user-uuid-1',
            phase: 'plan_approved',
            messages: [],
            approved_plan: PLAN_TEXT,
            proposed_recipe: null,
            parent_version_id: 'version-uuid-1',
            change_summary: null,
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        ]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: SESSION_ID,
            recipe_id: 'recipe-uuid-1',
            user_id: 'user-uuid-1',
            phase: 'plan_approved',
            messages: [],
            approved_plan: PLAN_TEXT,
            proposed_recipe: null,
            parent_version_id: 'version-uuid-1',
            change_summary: null,
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        ]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: SESSION_ID,
            recipe_id: 'recipe-uuid-1',
            user_id: 'user-uuid-1',
            phase: 'plan_approved',
            messages: [],
            approved_plan: PLAN_TEXT,
            proposed_recipe: null,
            parent_version_id: 'version-uuid-1',
            change_summary: null,
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    await expect(
      request(getApp())
        .post(
          `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/implement`,
        )
        .set('Authorization', 'Bearer valid-token'),
    ).resolves.toMatchObject({status: 500});
  });
});

// Former tweakAiSessions.implementParseError.test.ts.
// #536: the real parseAiJson throws AiResponseParseError (never
// RecipeImportError) for malformed or schema-invalid AI output, so a
// parse failure surfaces as the generic 502 — not a 422. The 422 path
// remains covered by the prepareImportedRecipeInput suite above.
describe('implementTweakAiSession parse errors', () => {
  beforeEach(() => {
    mockValidate.mockImplementation((() => ({ok: true, data: {}})) as never);
    mockParseAiJson.mockImplementation((() => {
      throw new actualValidateModule.AiResponseParseError(
        new Error('invalid recipe shape'),
      );
    }));
    mockExtractJsonFromAiText.mockImplementation((text: string) => text);
  });

  test('returns 502 when parseAiJson throws AiResponseParseError', async () => {
    nockAnthropicMessage('{}');
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: SESSION_ID,
            recipe_id: 'recipe-uuid-1',
            user_id: 'user-uuid-1',
            phase: 'plan_approved',
            messages: [],
            approved_plan: PLAN_TEXT,
            proposed_recipe: null,
            parent_version_id: 'version-uuid-1',
            change_summary: null,
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        ]),
      )
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: SESSION_ID,
            recipe_id: 'recipe-uuid-1',
            user_id: 'user-uuid-1',
            phase: 'plan_approved',
            messages: [],
            approved_plan: PLAN_TEXT,
            proposed_recipe: null,
            parent_version_id: 'version-uuid-1',
            change_summary: null,
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const res = makeRes();
    await implementTweakAiSession(
      {
        userId: 'user-uuid-1',
        params: {id: 'recipe-uuid-1', sessionId: SESSION_ID},
      } as never,
      res,
      mockQuery,
    );

    expect(res.statusCode).toBe(502);
    expect(res.json).toHaveBeenCalledWith({error: 'AI implementation failed'});
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'AI tweak implementation failed',
      expect.objectContaining({
        sessionId: SESSION_ID,
        recipeId: 'recipe-uuid-1',
        errorName: 'AiResponseParseError',
      }),
    );
  });
});

// #536: imported recipes are the longest in the system — approving a
// tweak plan on one must succeed, a truncated implement response must
// surface its specific error, and failures must be logged.
describe('#536 imported-recipe implement', () => {
  const longIngredients = Array.from({length: 30}, (_, i) =>
    makeIngredient({
      id: `ingredient-uuid-${i}`,
      sortOrder: i,
      name: `Imported ingredient ${i} with a long descriptive name`,
      notes: 'a long imported note describing preparation in detail',
    }),
  );
  const longInstructions = Array.from({length: 25}, (_, i) =>
    makeInstruction({
      id: `instruction-uuid-${i}`,
      stepNumber: i + 1,
      body: `Step ${i + 1}: a long imported instruction describing the technique, timing, and visual cues in considerable detail.`,
    }),
  );
  const importedRecipeRow = () =>
    makeRecipeDetailRow({
      ingredients: longIngredients,
      instructions: longInstructions,
    });
  const importedVersionRow = () =>
    makeVersionDetailRow({
      ingredients: longIngredients,
      instructions: longInstructions,
      cook_log_count: 0,
    });
  const mockApproveContext = () => {
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([importedRecipeRow()]))
      .mockResolvedValueOnce(makeQueryResult([importedVersionRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));
  };

  test('approve-plan succeeds on an imported-recipe-shaped fixture', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(IMPLEMENT_JSON);
    mockApproveContext();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          makeSessionRow({
            phase: 'preview_ready',
            approved_plan: PLAN_TEXT,
            proposed_recipe: JSON.parse(IMPLEMENT_JSON) as Record<
              string,
              unknown
            >,
          }),
        ]),
      );

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res).session.phase).toBe('preview_ready');
    expect(responseBody(res).preview.title).toBe('Improved Pasta');
    expect(anthropicCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({max_tokens: 16_384}),
    );
  });

  test('returns the specific error and logs when implement is truncated at max_tokens', async () => {
    nockSupabaseGetUser('user-uuid-1');
    anthropicCreateSpy.mockResolvedValueOnce({
      id: 'msg-test',
      type: 'message',
      role: 'assistant',
      content: [{type: 'text', text: '{"title":"Improved Pasta","descri'}],
      model: 'claude-sonnet-4-5',
      stop_reason: 'max_tokens',
      stop_sequence: null,
      usage: {input_tokens: 10, output_tokens: 16_384},
    } as never);
    mockApproveContext();

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(502);
    expect(responseBody(res).error).toBe('Recipe too large to implement in one pass');
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'AI tweak implementation failed',
      expect.objectContaining({
        sessionId: SESSION_ID,
        recipeId: 'recipe-uuid-1',
        errorName: 'AiResponseTruncatedError',
        errorMessage: 'Recipe too large to implement in one pass',
      }),
    );
  });

  test('logs the caught error on a generic implement failure', async () => {
    nockSupabaseGetUser('user-uuid-1');
    anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));
    mockApproveContext();

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(502);
    expect(responseBody(res).error).toBe('AI implementation failed');
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'AI tweak implementation failed',
      expect.objectContaining({
        sessionId: SESSION_ID,
        recipeId: 'recipe-uuid-1',
        errorName: 'Error',
        errorMessage: 'AI down',
      }),
    );
  });
});

describe('implement core error shapes', () => {
  const mockApproveContext = () => {
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeSessionRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeRecipeDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([makeVersionDetailRow()]))
      .mockResolvedValueOnce(makeQueryResult([]));
  };

  test('returns 422 when the AI-output parse throws a RecipeImportError', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nockAnthropicMessage(IMPLEMENT_JSON);
    mockParseAiJson.mockImplementation((() => {
      throw new RecipeImportError('bad import shape');
    }) as never);
    mockApproveContext();

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer <redacted>');

    expect(res.status).toBe(422);
    expect(responseBody(res).error).toBe('bad import shape');
  });

  test('logs a non-Error AI failure with the UnknownError fallback', async () => {
    nockSupabaseGetUser('user-uuid-1');
    anthropicCreateSpy.mockRejectedValueOnce('AI down as a string' as never);
    mockApproveContext();

    const res = await request(getApp())
      .post(
        `/api/recipes/recipe-uuid-1/tweak-ai-sessions/${SESSION_ID}/approve-plan`,
      )
      .set('Authorization', 'Bearer <redacted>');

    expect(res.status).toBe(502);
    expect(responseBody(res).error).toBe('AI implementation failed');
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      'AI tweak implementation failed',
      expect.objectContaining({
        sessionId: SESSION_ID,
        recipeId: 'recipe-uuid-1',
        errorName: 'UnknownError',
        errorMessage: 'AI down as a string',
      }),
    );
  });
});
