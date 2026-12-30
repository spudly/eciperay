import Anthropic from '@anthropic-ai/sdk';
import nock from 'nock';
import {jest} from '@jest/globals';
import request from 'supertest';

import {makeFetchResponse} from '../../test/fetchResponse.js';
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
import {spyOnGlobal} from '../../test/spyOnGlobal.js';
import {logger} from '../../lib/logger.js';

type ServerLogAttributes = Record<string, string | number | boolean>;
const mockServerLog = jest.fn<
  (level: string, message: string, attributes?: ServerLogAttributes) => void
>();

// serverLog (the PostHog pipeline) is a separate emission from the pino
// logger; mock it so tests can assert both pipelines carry the import
// outcomes (#497 review round). Route modules load lazily, after mocks.
jest.unstable_mockModule('../../lib/posthogLogs.js', () => ({
  initPostHogLogs: () => { /* Log pipeline is not under test here. */ },
  serverLog: mockServerLog,
  shutdownPostHogLogs: () => Promise.resolve(),
}));

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

// Captured before any test spies on globalThis.fetch: a spy left in
// place would otherwise delegate to the previous test's (reset) mock
// instead of the real fetch, breaking later tests' auth and fetches.
const REAL_FETCH = globalThis.fetch;

const SCHEMA_ORG_HTML = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","recipeYield":"4",
"recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;

const PLAIN_HTML =
  '<html><body>Just a recipe page with no schema.</body></html>';

const CLAUDE_RESPONSE = JSON.stringify({
  title: 'AI Parsed Pasta',
  description: 'A simple pasta dish.',
  servings: 2,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  sourceUrl: 'https://recipe.example.com',
  ingredients: [
    {
      sortOrder: 0,
      name: 'pasta',
      quantity: 100,
      unit: 'g',
      notes: null,
      isOptional: false,
    },
  ],
  instructions: [{stepNumber: 1, body: 'Cook pasta'}],
});

const mockSaveFlow = () => {
  mockBillingPlan(mockQuery, 'plus');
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
        : makeQueryResult([makeRecipeDetailRow({title: 'Pasta'})])) as typeof mockQuery);
};

// An existing library recipe identical to the schema.org fixture below
// (schema.org ingredient lines are split into name/quantity/unit on import,
// #307: "200g pasta" is stored as quantity 200, unit "g", name "pasta").
const DUPLICATE_CANDIDATE_ROW = {
  id: 'recipe-uuid-9',
  title: 'Pasta',
  ingredients: [
    {name: 'pasta', quantity: 200, unit: 'g', notes: null, isOptional: false},
  ],
};

describe('POST /recipes/import/url', () => {
  test('returns 201 RecipeDetail from schema.org JSON-LD when present', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasta');
    expect(responseBody(res).servings).toBe(4);
    expect(responseBody(res).userId).toBe('user-uuid-1');
  });

  test('stores the schema.org author on the provenance record (#900)', async () => {
    const htmlWithAuthor = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","author":{"@type":"Person","name":"Julia"},
"recipeYield":"4","recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/authored').reply(200, htmlWithAuthor);
    // #970: the import-time reword succeeds, so public-by-default applies.
    nockAnthropicMessage(
      JSON.stringify({
        title: 'Pasta',
        description: null,
        servings: 4,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
        ingredients: [
          {sortOrder: 0, name: 'pasta', quantity: 200, unit: 'g', notes: null, isOptional: false},
        ],
        instructions: [{stepNumber: 1, body: 'Bring a pot of water to the boil'}],
      }),
    );
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/authored'});
    expect(res.status).toBe(201);
    const provenanceCall = mockQuery.mock.calls.find(args =>
      args[0].includes('set provenance_source'),
    );
    expect(provenanceCall?.[1]).toEqual([
      'recipe-uuid-1',
      'import_url',
      'https://recipe.example.com/authored',
      'Julia',
      'public',
      // Owner id: the #969 internal/test guard parameter.
      'user-uuid-1',
    ]);
  });

  test('rewrites the source description and never assigns the source photo (#609 tranche 2)', async () => {
    const HEADNOTE =
      'My grandmother made this pasta every Sunday after church, and the whole neighborhood would drift in when they smelled it.';
    const REWRITTEN = 'Pasta in a slow-simmered tomato and basil sauce.';
    const htmlWithProse = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","description":${JSON.stringify(HEADNOTE)},
"image":["https://recipe.example.com/copyrighted-photo.jpg"],
"recipeYield":"4","recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/prose').reply(200, htmlWithProse);
    // #970: the import-time reword runs first (its own description is
    // then cleaned by the #609 description rewrite pass, the second
    // AI call; tag options are empty in the save flow, so no tag
    // call follows).
    nockAnthropicMessage(
      JSON.stringify({
        title: 'Pasta',
        description: 'A weeknight pasta in tomato sauce.',
        servings: 4,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
        ingredients: [
          {sortOrder: 0, name: 'pasta', quantity: 200, unit: 'g', notes: null, isOptional: false},
        ],
        instructions: [{stepNumber: 1, body: 'Bring a pot of water to the boil'}],
      }),
    );
    nockAnthropicMessage(REWRITTEN);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/prose'});
    expect(res.status).toBe(201);
    const versionInsert = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipe_versions'),
    );
    expect(versionInsert).toBeDefined();
    const params = versionInsert?.[1];
    if (!params) {
      throw new Error('expected recipe_versions insert params');
    }
    // Description saved is the rewritten dish description, never the
    // source's headnote prose verbatim.
    expect(params[3]).toBe(REWRITTEN);
    expect(JSON.stringify(mockQuery.mock.calls)).not.toContain('grandmother');
    // The source site's photograph is not assigned to the recipe.
    expect(params[7]).toBeNull();
    expect(JSON.stringify(mockQuery.mock.calls)).not.toContain(
      'copyrighted-photo',
    );
  });

  test('drops the description when the rewrite pass fails (#609 tranche 2)', async () => {
    const HEADNOTE =
      'My grandmother made this pasta every Sunday after church, and the whole neighborhood would drift in when they smelled it.';
    const htmlWithProse = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","description":${JSON.stringify(HEADNOTE)},
"recipeYield":"4","recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/prose').reply(200, htmlWithProse);
    anthropicCreateSpy.mockRejectedValueOnce(new Error('provider down'));
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/prose'});
    // The import still succeeds — with no description rather than the
    // verbatim source prose.
    expect(res.status).toBe(201);
    const versionInsert = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipe_versions'),
    );
    const params = versionInsert?.[1];
    if (!params) {
      throw new Error('expected recipe_versions insert params');
    }
    expect(params[3]).toBeNull();
    expect(JSON.stringify(mockQuery.mock.calls)).not.toContain('grandmother');
  });

  test('retries with browser headers when the site refuses the bot agent (#400)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com')
      .get('/blocked')
      .reply(403, 'Forbidden')
      .get('/blocked')
      .matchHeader('user-agent', /Mozilla/)
      .reply(200, SCHEMA_ORG_HTML);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/blocked'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasta');
  });

  test('falls back to Crawlbase only after the direct fetches fail (#476)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    try {
      nockSupabaseGetUser('user-uuid-1');
      // Bot fetch refused, browser-header retry refused too.
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      const crawlbase = nock('https://api.crawlbase.com')
        .get('/')
        .query({
          token: 'test-crawlbase-token',
          url: 'https://recipe.example.com/blocked',
        })
        .reply(200, SCHEMA_ORG_HTML);
      mockSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer valid-token')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(res.status).toBe(201);
      expect(responseBody(res).title).toBe('Pasta');
      expect(crawlbase.isDone()).toBe(true);
    } finally {
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('returns the direct fetch error when Crawlbase also fails, without leaking the token (#476)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingPlan(mockQuery, 'plus');
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      nock('https://api.crawlbase.com')
        .get('/')
        .query(true)
        .reply(403, 'Forbidden');
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer valid-token')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(res.status).toBe(422);
      expect(JSON.stringify(responseBody(res))).not.toContain('test-crawlbase-token');
      expect(JSON.stringify(responseBody(res))).not.toContain('crawlbase');
    } finally {
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('returns the fetch error when Crawlbase reports a blocked original status (#476)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingPlan(mockQuery, 'plus');
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      // The proxy itself answers 200, but the origin's own status was
      // a 404: the import must fail rather than parse the body. No
      // save flow is mocked, so reaching the save would fail here.
      const crawlbase = nock('https://api.crawlbase.com')
        .get('/')
        .query(true)
        .reply(200, SCHEMA_ORG_HTML, {original_status: '404'});
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer valid-token')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(crawlbase.isDone()).toBe(true);
      expect(res.status).toBe(422);
      expect(responseBody(res).error).toContain("couldn't fetch that page");
    } finally {
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('does not call Crawlbase when the direct fetch succeeds (#476)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
      const crawlbase = nock('https://api.crawlbase.com')
        .get('/')
        .query(true)
        .reply(200, 'should not be used');
      mockSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer valid-token')
        .send({url: 'https://recipe.example.com/'});
      expect(res.status).toBe(201);
      expect(crawlbase.isDone()).toBe(false);
    } finally {
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
      nock.cleanAll();
    }
  });

  test('falls back to Claude when no schema.org Recipe found', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/plain').reply(200, PLAIN_HTML);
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
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/plain'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('AI Parsed Pasta');
  });

  test('imports from the og:description text when a video page has no structured data (#873)', async () => {
    const REEL_DESCRIPTION =
      'Honey chicken stuffed sweet potatoes: stuff roasted sweet potatoes with shredded honey garlic chicken, top with cheese, and broil until bubbly.';
    const REEL_HTML = `<html><head>
<meta property="og:title" content="Honey Chicken Stuffed Sweet Potatoes">
<meta property="og:description" content="${REEL_DESCRIPTION}">
</head><body><div id="root"></div></body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://www.facebook.com').get('/reel/123').reply(200, REEL_HTML);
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
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.facebook.com/reel/123'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('AI Parsed Pasta');
    // The text handed to the parser is the description text from the
    // raw HTML, and the saved recipe keeps the original reel URL as
    // its source (the CLAUDE_RESPONSE fixture carries it through the
    // parse; the route passes the reel URL as the parse sourceUrl).
    expect(JSON.stringify(anthropicCreateSpy.mock.calls)).toContain(
      'Honey chicken stuffed sweet potatoes',
    );
    const versionInsert = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipe_versions'),
    );
    expect(JSON.stringify(versionInsert?.[1] ?? [])).toContain(
      'https://www.facebook.com/reel/123',
    );
  });

  test('imports from the embedded desc when a TikTok page has no structured data (#873)', async () => {
    const TIKTOK_DESC =
      'Just blend 4 hard boiled eggs, 2-3 Tbsp spicy brown mustard, 1/2 cup water, a splash of ACV, and a pinch of sea salt until smooth.';
    const embedded = JSON.stringify({
      __DEFAULT_SCOPE__: {
        'webapp.video-detail': {
          itemInfo: {itemStruct: {desc: TIKTOK_DESC}},
        },
      },
    });
    const TIKTOK_HTML = `<html><head></head><body><script id="__UNIVERSAL_DATA__" type="application/json">${embedded}</script></body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://www.tiktok.com')
      .get('/@cook/video/456')
      .reply(200, TIKTOK_HTML);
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
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.tiktok.com/@cook/video/456'});
    expect(res.status).toBe(201);
    expect(JSON.stringify(anthropicCreateSpy.mock.calls)).toContain(
      '4 hard boiled eggs',
    );
  });

  test('keeps the generic no-recipe error when a usable description exists but parses to no recipe (#873)', async () => {
    const REEL_HTML = `<html><head>
<meta property="og:description" content="Watch me unbox this kitchen gadget and talk about my day for a while, no cooking involved at all.">
</head><body></body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://www.facebook.com').get('/reel/789').reply(200, REEL_HTML);
    nockAnthropicMessage('This page is not a recipe.');
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.facebook.com/reel/789'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error: "Sorry, we weren't able to find the recipe on that page.",
    });
  });

  test('keeps the generic no-recipe error when a substantial body parses to no recipe (#873)', async () => {
    const LONG_BODY = `<html><body><p>${'A long blog post about kitchen renovations, cabinets, countertops, lighting, and flooring choices for a full remodel season. '.repeat(3)}</p></body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/blog').reply(200, LONG_BODY);
    nockAnthropicMessage('This page is not a recipe.');
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/blog'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error: "Sorry, we weren't able to find the recipe on that page.",
    });
  });

  test('includes the document title in the fallback text when the body does not repeat it (#873)', async () => {
    const TITLED_HTML =
      '<html><head><title>Weeknight Pasta Bake</title></head><body>Just a recipe page with no schema.</body></html>';
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/titled').reply(200, TITLED_HTML);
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
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/titled'});
    expect(res.status).toBe(201);
    expect(JSON.stringify(anthropicCreateSpy.mock.calls)).toContain(
      'Weeknight Pasta Bake',
    );
  });

  test('does not duplicate the title in the fallback text when the body already carries it (#873)', async () => {
    const TITLED_HTML =
      '<html><head><meta property="og:title" content="Just a recipe page"></head><body>Just a recipe page with no schema.</body></html>';
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com')
      .get('/titled-body')
      .reply(200, TITLED_HTML);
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
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/titled-body'});
    expect(res.status).toBe(201);
  });

  test('returns 422 with the specific no-description error when a page has no recipe text at all (#873)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com')
      .get('/empty')
      .reply(200, '<html><head></head><body></body></html>');
    mockBillingMetered(mockQuery, 'plus');
    // One more response for refundAiCall's UPDATE on the failure path.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/empty'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error:
        "We couldn't find a recipe on that page — it has no structured recipe data and no recipe text in its description. If the recipe is in the video or post text, try pasting that text instead.",
    });
    // No parse call is spent on a page with nothing to extract from.
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('falls back to the extracted page body when a page has no structured data and no usable description (#1222)', async () => {
    // Elementor-style blog page: the only JSON-LD is an Article, there
    // is no meta description, and the recipe is ordinary body text
    // inside the post — behind site chrome the raw body text would
    // put ahead of it in the parser's bounded slice.
    const BODY_ONLY_HTML = `<html><head>
<script type="application/ld+json">{"@type":"Article","headline":"2-Ingredient Cauliflower Fudge"}</script>
</head><body>
<header><nav><p>SiteNavMarker Home Recipes About Contact Subscribe</p></nav></header>
<main><article>
<h1>2-Ingredient Cauliflower Fudge</h1>
<p>This fudge is rich, chocolatey, and made with just two ingredients.</p>
<h2>Ingredients</h2>
<ul><li>1 head cauliflower</li><li>1 cup chocolate chips</li></ul>
<h2>Instructions</h2>
<ol><li>Steam the cauliflower until tender.</li><li>Blend with the melted chocolate chips until smooth, then chill until set.</li></ol>
</article></main>
<footer><p>FooterMarker Copyright and newsletter signup</p></footer>
</body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/body-only').reply(200, BODY_ONLY_HTML);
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
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/body-only'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('AI Parsed Pasta');
    // The parser received the extracted article text — recipe lines
    // included, site chrome stripped.
    const parserText = JSON.stringify(anthropicCreateSpy.mock.calls);
    expect(parserText).toContain('1 head cauliflower');
    expect(parserText).toContain('Steam the cauliflower until tender');
    expect(parserText).not.toContain('SiteNavMarker');
    expect(parserText).not.toContain('FooterMarker');
  });

  test('records import_url provenance with the source URL on a body-fallback import (#1222)', async () => {
    const BODY_ONLY_HTML = `<html><body><main><article>
<h1>2-Ingredient Cauliflower Fudge</h1>
<ul><li>1 head cauliflower</li><li>1 cup chocolate chips</li></ul>
<ol><li>Steam the cauliflower until tender.</li><li>Blend with the melted chocolate chips until smooth, then chill until set.</li></ol>
</article></main></body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/body-only').reply(200, BODY_ONLY_HTML);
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
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/body-only'});
    expect(res.status).toBe(201);
    const provenanceCall = mockQuery.mock.calls.find(args =>
      args[0].includes('set provenance_source'),
    );
    expect(provenanceCall?.[1]?.[1]).toBe('import_url');
    expect(provenanceCall?.[1]?.[2]).toBe(
      'https://recipe.example.com/body-only',
    );
  });

  test('returns 422 with the existing no-recipe-text error when the body is only boilerplate (#1222)', async () => {
    const BOILERPLATE_ONLY_HTML = `<html><head></head><body>
<header><nav><p>Home Recipes About Contact</p></nav></header>
<script>window.__data = {"page":"home"};</script>
<footer><p>Copyright and newsletter signup</p></footer>
</body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com')
      .get('/boilerplate')
      .reply(200, BOILERPLATE_ONLY_HTML);
    mockBillingMetered(mockQuery, 'plus');
    // One more response for refundAiCall's UPDATE on the failure path.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/boilerplate'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error:
        "We couldn't find a recipe on that page — it has no structured recipe data and no recipe text in its description. If the recipe is in the video or post text, try pasting that text instead.",
    });
    // No parse call is spent on a page whose body yields no recipe text.
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('imports structured-data pages exactly as before, with no body fallback (#1222)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/'});
    expect(res.status).toBe(201);
    // The schema.org values (servings 4), not the Claude fixture's
    // (servings 2): the structured path answered, the fallback never ran.
    expect(responseBody(res).title).toBe('Pasta');
    expect(responseBody(res).servings).toBe(4);
  });

  test('returns 409 with the duplicate warning when the recipe already exists (#296)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([DUPLICATE_CANDIDATE_ROW]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/'});
    expect(res.status).toBe(409);
    expect(responseBody(res).error).toBe('duplicate_recipe');
    expect(responseBody(res).duplicate).toEqual({
      recipeId: 'recipe-uuid-9',
      title: 'Pasta',
    });
    expect(responseBody(res).message).toContain('already exists in your library');
    const insertCall = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipes'),
    );
    expect(insertCall).toBeUndefined();
  });

  test('returns 409 without refunding the AI call when the Claude fallback parse duplicates (#296)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/plain').reply(200, PLAIN_HTML);
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'recipe-uuid-9',
            title: 'AI Parsed Pasta',
            ingredients: [
              {
                name: 'pasta',
                quantity: 100,
                unit: 'g',
                notes: null,
                isOptional: false,
              },
            ],
          },
        ]),
      );
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/plain'});
    expect(res.status).toBe(409);
    expect(responseBody(res).error).toBe('duplicate_recipe');
    // The parse succeeded, so its AI call stays charged: no refund on the
    // duplicate path, or repeated duplicate imports would bypass the
    // monthly quota entirely (#296).
    const refundCall = mockQuery.mock.calls.find(args =>
      args[0].includes('update ai_usage'),
    );
    expect(refundCall).toBeUndefined();
    const insertCall = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipes'),
    );
    expect(insertCall).toBeUndefined();
  });

  test('returns 422 and creates nothing when extraction finds no recipe content (#1058)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/plain').reply(200, PLAIN_HTML);
    // The parser can only produce a placeholder shell: no ingredients,
    // no instructions, and a rewriter-style refusal as the description.
    nockAnthropicMessage(
      JSON.stringify({
        title: 'Unknown Recipe',
        description:
          'I cannot rewrite this as it does not contain a recipe description to work with.',
        servings: 1,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
        sourceUrl: 'https://recipe.example.com/plain',
        ingredients: [],
        instructions: [],
      }),
    );
    // The generated-description fallback also refuses; it must not be
    // persisted either.
    nockAnthropicMessage(
      'I cannot provide a rewritten description because no recipe content was provided to rewrite.',
    );
    mockBillingMetered(mockQuery, 'plus');
    // One more response for refundAiCall's UPDATE on the failure path.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/plain'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error: "Sorry, we weren't able to find the recipe on that page.",
    });
    const insertCall = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipes'),
    );
    expect(insertCall).toBeUndefined();
    const versionInsert = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipe_versions'),
    );
    expect(versionInsert).toBeUndefined();
  });

  test('is not blocked as a duplicate of an empty library recipe (#1058)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      // Tag options for the save flow.
      .mockResolvedValueOnce(makeQueryResult([]))
      // Duplicate check (#296): the only candidate is an empty shell
      // (no ingredients, no instructions) — it must never match.
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'recipe-uuid-empty',
            title: 'Pasta',
            ingredients: [],
            instructions: [],
          },
        ]),
      )
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id}))
            )
          : makeQueryResult([makeRecipeDetailRow({title: 'Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasta');
  });

  test('imports anyway with allowDuplicate after the warning (#296)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
    // The duplicate lookup is skipped entirely, so the mock sequence is
    // the plain save flow minus the candidate response.
    mockBillingPlan(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id}))
            )
          : makeQueryResult([makeRecipeDetailRow({title: 'Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/', allowDuplicate: true});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasta');
  });

  test('returns 400 when URL is invalid', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'not-a-url'});
    expect(res.status).toBe(400);
  });

  test('returns 402 when a free user at the recipe cap imports by URL', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
    mockBillingPlan(mockQuery, 'free');
    mockQuery.mockResolvedValueOnce(makeQueryResult([{count: '50'}]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/'});
    expect(res.status).toBe(402);
    expect(responseBody(res)).toEqual({error: 'recipe_limit', used: 50, limit: 50});
  });

  test('returns 402 from the atomic recheck when the cap is hit mid-import', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
    mockBillingPlan(mockQuery, 'free');
    // Early check passes (49 < 50), but the atomic recheck during save sees 50.
    mockQuery.mockResolvedValueOnce(makeQueryResult([{count: '49'}]));
    mockQuery.mockResolvedValueOnce(makeQueryResult([{count: '50'}]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/'});
    expect(res.status).toBe(402);
    expect(responseBody(res)).toEqual({error: 'recipe_limit', used: 50, limit: 50});
  });

  test('returns 402 from the early cap check without fetching the page', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'free');
    // Cap already hit (50 >= 50), so the page is never fetched.
    mockQuery.mockResolvedValueOnce(makeQueryResult([{count: '50'}]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/'});
    expect(res.status).toBe(402);
    expect(responseBody(res)).toEqual({error: 'recipe_limit', used: 50, limit: 50});
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .send({url: 'https://x.com'});
    expect(res.status).toBe(401);
  });

  test('returns 422 with a fetch message when the page returns a non-ok status (#297)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    nock('https://recipe.example.com').get('/bad').reply(403, 'Forbidden');
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/bad'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error:
        "We couldn't fetch that page \u2014 the site may be blocking imports. Try pasting the recipe text instead.",
    });
  });

  test('returns 422 with a fetch message when fetch resolves with a non-ok response (#297)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    // nock does not reliably intercept fetch; mock it directly so the
    // `!response.ok` branch in fetchPage is exercised.
    const fetchSpy = spyOnGlobal('fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('recipe.example.com')) {
          return Promise.resolve(makeFetchResponse({ok: false, status: 502}));
        }
        return REAL_FETCH(input, init);
      });

    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/unavailable'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error:
        "We couldn't fetch that page \u2014 the site may be blocking imports. Try pasting the recipe text instead.",
    });
  });

  test('returns 422 blocked_by_site when a SiteGround challenge page answers 202 (#1352)', async () => {
    // The reproduced glowingfoodie.com shape: HTTP 202 with a tiny
    // body that is only a meta-refresh to the sgcaptcha interstitial.
    const SITEGROUND_CHALLENGE =
      '<html><head><title>Robot Challenge Screen</title><meta http-equiv="refresh" content="0;url=https://glowingfoodie.example.com/.well-known/sgcaptcha/?r=abc123"></head><body></body></html>';
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    nock('https://glowingfoodie.example.com')
      .get('/cranberry-orange-cake/')
      .reply(202, SITEGROUND_CHALLENGE);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://glowingfoodie.example.com/cranberry-orange-cake/'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error: 'blocked_by_site',
      message:
        "We couldn't fetch that page — the site may be blocking imports. Try pasting the recipe text instead.",
    });
    // No parse call is spent on a page the fetch never really saw.
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('returns 422 blocked_by_site when a Cloudflare challenge page answers 200 (#1352)', async () => {
    const CLOUDFLARE_CHALLENGE = `<html><head><title>Just a moment...</title></head>
<body><p>Checking the site connection security</p>
<script src="/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1"></script>
</body></html>`;
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    nock('https://recipe.example.com')
      .get('/challenged')
      .reply(200, CLOUDFLARE_CHALLENGE);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/challenged'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error: 'blocked_by_site',
      message:
        "We couldn't fetch that page — the site may be blocking imports. Try pasting the recipe text instead.",
    });
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('returns 422 blocked_by_site when a small stub refreshes to a captcha host (#1352)', async () => {
    const CAPTCHA_STUB =
      '<html><head><meta http-equiv="refresh" content="0;url=https://captcha.mysitearea.com/challenge"></head></html>';
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    nock('https://recipe.example.com')
      .get('/captcha-wall')
      .reply(200, CAPTCHA_STUB);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/captcha-wall'});
    expect(res.status).toBe(422);
    expect(responseBody(res).error).toBe('blocked_by_site');
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('returns 422 blocked_by_site when a small stub body is only a challenge script (#1352)', async () => {
    const CHALLENGE_STUB =
      '<html><body><script>window.__challengeCheck = true;</script><p>Please wait while we verify your connection.</p></body></html>';
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    nock('https://recipe.example.com')
      .get('/stub-wall')
      .reply(200, CHALLENGE_STUB);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://recipe.example.com/stub-wall'});
    expect(res.status).toBe(422);
    expect(responseBody(res).error).toBe('blocked_by_site');
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('cancels both response bodies when the browser-header retry also fails (#400)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const botCancel = jest.fn(() => Promise.resolve());
    const retryCancel = jest.fn(() => Promise.resolve());
    const fetchSpy = spyOnGlobal('fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('recipe.example.com')) {
          const headers = (init?.headers ?? {}) as Record<string, string>;
          const isRetry = (headers['User-Agent'] ?? '').includes('Mozilla');
          return Promise.resolve({
            ok: false,
            status: 403,
            body: {cancel: isRetry ? retryCancel : botCancel},
          } as unknown as Response);
        }
        return REAL_FETCH(input, init);
      });

    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/blocked'});
    fetchSpy.mockRestore();
    expect(botCancel).toHaveBeenCalledTimes(1);
    expect(retryCancel).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error:
        "We couldn't fetch that page \u2014 the site may be blocking imports. Try pasting the recipe text instead.",
    });
  });

  test('returns 422 with a fetch message when the fetch itself fails (#297)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockBillingPlan(mockQuery, 'plus');
    const fetchSpy = spyOnGlobal('fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('recipe.example.com')) {
          return Promise.reject(new Error('getaddrinfo ENOTFOUND'));
        }
        return REAL_FETCH(input, init);
      });

    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/down'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error:
        "We couldn't fetch that page \u2014 the site may be blocking imports. Try pasting the recipe text instead.",
    });
  });

  test('logs a skipped outcome when the fallback has no token configured (#497)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    delete process.env['CRAWLBASE_TOKEN'];
    const warnSpy = jest.spyOn(logger, 'warn');
    mockServerLog.mockClear();
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingPlan(mockQuery, 'plus');
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(res.status).toBe(422);
      const fallbackCall = warnSpy.mock.calls.find(
        call =>
          (call[0] as {event?: string} | undefined)?.event ===
          'url_import_fetch',
      );
      expect(fallbackCall?.[0]).toMatchObject({
        host: 'recipe.example.com',
        directStatus: 403,
        proxyOutcome: 'skipped',
        crawlbaseTokenPresent: false,
      });
      // The PostHog pipeline gets its own serverLog emission, separate
      // from the pino line: absent statuses flatten to 'none' (#497).
      const serverLogCall = mockServerLog.mock.calls.find(
        call => call[2]?.['event'] === 'url_import_fetch',
      );
      expect(serverLogCall?.[2]).toMatchObject({
        host: 'recipe.example.com',
        directStatus: 403,
        proxyOutcome: 'skipped',
        proxyStatus: 'none',
        originalStatus: 'none',
        proxyErrorClass: 'none',
        crawlbaseTokenPresent: false,
      });
    } finally {
      warnSpy.mockRestore();
      if (previous !== undefined) {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('returns 422 with the specific no-description message when the page has neither structured data nor usable description text (#297, #873)', async () => {
    const parseWarnSpy = jest.spyOn(logger, 'warn');
    mockServerLog.mockClear();
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/plain').reply(200, PLAIN_HTML);
    // Claude cannot extract a recipe from the page text, so its reply
    // fails recipe-schema validation (AiResponseParseError).
    nockAnthropicMessage('This page is not a recipe.');
    mockBillingMetered(mockQuery, 'plus');
    // One more response for refundAiCall's UPDATE on the failure path.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/plain'});
    expect(res.status).toBe(422);
    expect(responseBody(res)).toEqual({
      error:
        "We couldn't find a recipe on that page — it has no structured recipe data and no recipe text in its description. If the recipe is in the video or post text, try pasting that text instead.",
    });
    // The parse stage logs its outcome token-free (#497 review round).
    const parseCall = parseWarnSpy.mock.calls.find(
      call =>
        (call[0] as {event?: string} | undefined)?.event ===
        'url_import_parse',
    );
    expect(parseCall?.[0]).toMatchObject({
      host: 'recipe.example.com',
      outcome: 'no_usable_text',
    });
    // The parse stage's serverLog emission is its own, separate from any
    // fetch-stage emission: its own event and outcome (#497 review round).
    const parseServerLogCall = mockServerLog.mock.calls.find(
      call => call[2]?.['event'] === 'url_import_parse',
    );
    expect(parseServerLogCall?.[2]).toMatchObject({
      host: 'recipe.example.com',
      outcome: 'no_usable_text',
    });
    parseWarnSpy.mockRestore();
  });

  test('budgets the Crawlbase fallback at 90s, matching the Crawlbase client default (#497)', async () => {
    // Dynamic import only: a static import of this module at the top of
    // the file would load it (with the real posthogLogs) before the
    // unstable_mockModule registration for posthogLogs takes effect.
    const {CRAWLBASE_TIMEOUT_MS} = await import('./importFromUrl.js');
    expect(CRAWLBASE_TIMEOUT_MS).toBe(90_000);
  });

  test('logs a token-free success line when the Crawlbase fallback rescues the import (#497)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    const infoSpy = jest.spyOn(logger, 'info');
    mockServerLog.mockClear();
    try {
      nockSupabaseGetUser('user-uuid-1');
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      nock('https://api.crawlbase.com')
        .get('/')
        .query(true)
        .reply(200, SCHEMA_ORG_HTML, {original_status: '200'});
      mockSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(res.status).toBe(201);
      const fallbackCall = infoSpy.mock.calls.find(
        call =>
          (call[0] as {event?: string} | undefined)?.event ===
          'url_import_fetch',
      );
      expect(fallbackCall).toBeDefined();
      expect(fallbackCall?.[0]).toMatchObject({
        host: 'recipe.example.com',
        directStatus: 403,
        directErrorClass: 'http',
        proxyOutcome: 'success',
        proxyStatus: 200,
        originalStatus: 200,
      });
      expect(JSON.stringify(fallbackCall)).not.toContain(
        'test-crawlbase-token',
      );
      // The separate serverLog emission carries the same outcome with
      // flattened attributes — and never the token (#497 review round).
      const serverLogCall = mockServerLog.mock.calls.find(
        call => call[2]?.['event'] === 'url_import_fetch',
      );
      expect(serverLogCall?.[2]).toMatchObject({
        host: 'recipe.example.com',
        directStatus: 403,
        proxyOutcome: 'success',
        proxyStatus: 200,
        originalStatus: 200,
        crawlbaseTokenPresent: true,
      });
      expect(JSON.stringify(serverLogCall)).not.toContain(
        'test-crawlbase-token',
      );
    } finally {
      infoSpy.mockRestore();
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('logs the proxy status when Crawlbase itself refuses the request (#497)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    const warnSpy = jest.spyOn(logger, 'warn');
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingPlan(mockQuery, 'plus');
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      nock('https://api.crawlbase.com').get('/').query(true).reply(403, 'No');
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(res.status).toBe(422);
      const fallbackCall = warnSpy.mock.calls.find(
        call =>
          (call[0] as {event?: string} | undefined)?.event ===
          'url_import_fetch',
      );
      expect(fallbackCall?.[0]).toMatchObject({
        directStatus: 403,
        proxyOutcome: 'failure',
        proxyStatus: 403,
        proxyErrorClass: 'http',
      });
      expect(JSON.stringify(fallbackCall)).not.toContain(
        'test-crawlbase-token',
      );
    } finally {
      warnSpy.mockRestore();
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('logs original-status when the origin still refuses through the proxy (#497)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    const warnSpy = jest.spyOn(logger, 'warn');
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingPlan(mockQuery, 'plus');
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      nock('https://api.crawlbase.com')
        .get('/')
        .query(true)
        .reply(200, 'Forbidden', {original_status: '403'});
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(res.status).toBe(422);
      const fallbackCall = warnSpy.mock.calls.find(
        call =>
          (call[0] as {event?: string} | undefined)?.event ===
          'url_import_fetch',
      );
      expect(fallbackCall?.[0]).toMatchObject({
        proxyOutcome: 'failure',
        proxyStatus: 200,
        originalStatus: 403,
        proxyErrorClass: 'http',
      });
    } finally {
      warnSpy.mockRestore();
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('logs a timeout class when the Crawlbase attempt times out (#497)', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    const warnSpy = jest.spyOn(logger, 'warn');
    const fetchSpy = spyOnGlobal('fetch').mockImplementation((input, init) => {
        if (String(input instanceof Request ? input.url : input).startsWith('https://api.crawlbase.com')) {
          return Promise.reject(
            new DOMException('The operation timed out', 'TimeoutError'),
          );
        }
        return REAL_FETCH(input, init);
      });
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingPlan(mockQuery, 'plus');
      nock('https://recipe.example.com')
        .get('/blocked')
        .reply(403, 'Forbidden')
        .get('/blocked')
        .reply(403, 'Forbidden');
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/blocked'});
      expect(res.status).toBe(422);
      const fallbackCall = warnSpy.mock.calls.find(
        call =>
          (call[0] as {event?: string} | undefined)?.event ===
          'url_import_fetch',
      );
      expect(fallbackCall?.[0]).toMatchObject({
        proxyOutcome: 'failure',
        proxyStatus: null,
        proxyErrorClass: 'timeout',
      });
      expect(JSON.stringify(fallbackCall)).not.toContain(
        'test-crawlbase-token',
      );
    } finally {
      fetchSpy.mockRestore();
      warnSpy.mockRestore();
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });

  test('returns 502 AI service error for a genuine provider failure (#297)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/plain').reply(200, PLAIN_HTML);
    anthropicCreateSpy.mockRejectedValueOnce(
      new Anthropic.APIError(500, undefined, 'AI failed', undefined),
    );
    mockBillingMetered(mockQuery, 'plus');
    // One more response for refundAiCall's UPDATE on the failure path.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/plain'});
    expect(res.status).toBe(502);
    expect(responseBody(res)).toEqual({error: 'AI service error'});
  });
});

describe('POST /recipes/import/url failing body cancels', () => {
  test('still returns 422 when every response body cancel rejects', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    try {
      nockSupabaseGetUser('user-uuid-1');
      mockBillingPlan(mockQuery, 'plus');
      const fetchSpy = spyOnGlobal('fetch').mockImplementation((input, init) => {
          if (
            typeof input === 'string' &&
            (input.includes('recipe.example.com') ||
              input.includes('api.crawlbase.com'))
          ) {
            return Promise.resolve({
              ok: false,
              status: 403,
              headers: new Headers(),
              body: {
                cancel: () => Promise.reject(new Error('cancel failed')),
              },
            } as unknown as Response);
          }
          return REAL_FETCH(input, init);
        });

      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/blocked'});
      fetchSpy.mockRestore();
      expect(res.status).toBe(422);
      expect(responseBody(res)).toEqual({
        error:
          "We couldn't fetch that page — the site may be blocking imports. Try pasting the recipe text instead.",
      });
    } finally {
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });
});

describe('POST /recipes/import/url Crawlbase original-status parsing', () => {
  test('treats a non-positive original-status header as absent', async () => {
    const previous = process.env['CRAWLBASE_TOKEN'];
    process.env['CRAWLBASE_TOKEN'] = 'test-crawlbase-token';
    try {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage('This page is not a recipe.');
      mockBillingMetered(mockQuery, 'plus');
      // One more response for refundAiCall's UPDATE on the failure path.
      mockQuery.mockResolvedValueOnce(makeQueryResult([]));
      const fetchSpy = spyOnGlobal('fetch').mockImplementation((input, init) => {
          if (
            typeof input === 'string' &&
            input.includes('api.crawlbase.com')
          ) {
            return Promise.resolve({
              ok: true,
              status: 200,
              headers: new Headers({'original-status': '0'}),
              text: () =>
                Promise.resolve(
                  '<html><head><title>Plain</title></head><body>No recipe here.</body></html>',
                ),
              body: {cancel: () => Promise.resolve()},
            } as unknown as Response);
          }
          if (
            typeof input === 'string' &&
            input.includes('recipe.example.com')
          ) {
            return Promise.resolve({
              ok: false,
              status: 403,
              headers: new Headers(),
              body: {cancel: () => Promise.resolve()},
            } as unknown as Response);
          }
          return REAL_FETCH(input, init);
        });

      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/blocked'});
      fetchSpy.mockRestore();
      // The fallback fetch succeeded (original-status 0 is not a failure),
      // so the request reaches the parse stage, which finds no recipe —
      // and this stub page has no usable description text either, so
      // the specific #873 error answers.
      expect(res.status).toBe(422);
      expect(responseBody(res)).toEqual({
        error:
          "We couldn't find a recipe on that page — it has no structured recipe data and no recipe text in its description. If the recipe is in the video or post text, try pasting that text instead.",
      });
    } finally {
      if (previous === undefined) {
        delete process.env['CRAWLBASE_TOKEN'];
      } else {
        process.env['CRAWLBASE_TOKEN'] = previous;
      }
    }
  });
});

describe('POST /recipes/import/url coverage edges (#1285)', () => {
  test('imports a schema.org recipe whose source tag names match no user tag', async () => {
    const htmlWithCategory = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","recipeYield":"4",
"recipeCategory":"Weeknight Dinner","keywords":"pasta, easy",
"recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com')
      .get('/tagged')
      .reply(200, htmlWithCategory);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/tagged'});
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('Pasta');
  });

  test('saves a schema.org import whose steps all parse to empty text, logging the empty import', async () => {
    const htmlEmptySteps = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","recipeYield":"4",
"recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":""}]}
</script></head></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com')
      .get('/empty-steps')
      .reply(200, htmlEmptySteps);
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/empty-steps'});
    expect(res.status).toBe(201);
  });

  test('returns 422 and creates nothing when the parsed title is an AI refusal', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/plain').reply(200, PLAIN_HTML);
    nockAnthropicMessage(
      JSON.stringify({
        title: "I'm sorry, but I can't do that.",
        description: 'A simple pasta dish.',
        servings: 2,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
        sourceUrl: 'https://recipe.example.com/plain',
        ingredients: [
          {
            sortOrder: 0,
            name: 'pasta',
            quantity: 100,
            unit: 'g',
            notes: null,
            isOptional: false,
          },
        ],
        instructions: [{stepNumber: 1, body: 'Cook pasta'}],
      }),
    );
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/plain'});
    expect(res.status).toBe(422);
    const insertCall = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipes'),
    );
    expect(insertCall).toBeUndefined();
  });
});

describe('POST /recipes/import/url AI quota and refusal edges (#1285 tranche 7)', () => {
  test('returns 402 with the import message when the AI quota is exhausted on a markup-free page', async () => {
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com').get('/plain').reply(200, PLAIN_HTML);
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {calls: 999, period_start: '2026-10-01', allowed: false},
      ]),
    );
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/plain'});
    expect(res.status).toBe(402);
    expect(responseBody(res).error).toBe('ai_quota_exhausted');
    expect(responseBody(res).message).toContain(
      'Pages with recipe markup still import for free',
    );
  });

  test('saves a null description when the reworded description is an AI refusal', async () => {
    const htmlWithProse = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","description":"A family pasta.",
"recipeYield":"4","recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;
    nockSupabaseGetUser('user-uuid-1');
    nock('https://recipe.example.com')
      .get('/refusal-desc')
      .reply(200, htmlWithProse);
    // Reword pass returns a refusal as the description; the title and
    // content survive, so the import saves with the description nulled
    // by the sanitizer instead of persisting the refusal text.
    nockAnthropicMessage(
      JSON.stringify({
        title: 'Pasta',
        description: "I'm sorry, but I can't help with that.",
        servings: 4,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
        ingredients: [
          {sortOrder: 0, name: 'pasta', quantity: 200, unit: 'g', notes: null, isOptional: false},
        ],
        instructions: [{stepNumber: 1, body: 'Boil water'}],
      }),
    );
    nockAnthropicMessage("I'm sorry, but I can't help with that.");
    mockSaveFlow();
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer <redacted>')
      .send({url: 'https://recipe.example.com/refusal-desc'});
    expect(res.status).toBe(201);
    const versionInsert = mockQuery.mock.calls.find(args =>
      args[0].includes('insert into recipe_versions'),
    );
    const params = versionInsert?.[1];
    if (!params) {
      throw new Error('expected recipe_versions insert params');
    }
    expect(params[3]).toBeNull();
  });
});

describe('POST /recipes/import/url — YouTube videos (#1403)', () => {
  const YT_PLAYER = {
    playabilityStatus: {status: 'OK'},
    videoDetails: {
      title: 'Corn Pop Crack!',
      shortDescription: 'Ingredients: 1 bag corn pops, 1 cup sugar, 1 stick butter',
      author: 'Ken Click',
    },
    captions: {
      playerCaptionsTracklistRenderer: {
        captionTracks: [
          {
            baseUrl: 'https://www.youtube.com/api/timedtext?v=jhTV68uWtbI&lang=en',
            languageCode: 'en',
            name: {simpleText: 'English'},
          },
        ],
      },
    },
  };
  const YT_JSON3 = JSON.stringify({
    events: [
      {segs: [{utf8: 'Melt the butter and sugar'}]},
      {segs: [{utf8: 'Pour over the corn pops'}]},
    ],
  });

  const mockYouTubeFetch = (player: unknown, transcript = YT_JSON3) =>
    spyOnGlobal('fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : '';
      if (url.includes('youtube.com/watch')) {
        return Promise.resolve(
          makeFetchResponse({
            text: () =>
              Promise.resolve('<html>"INNERTUBE_API_KEY":"test-key"</html>'),
          }),
        );
      }
      if (url.includes('youtubei/v1/player')) {
        return Promise.resolve(
          makeFetchResponse({json: () => Promise.resolve(player)}),
        );
      }
      if (url.includes('timedtext')) {
        return Promise.resolve(
          makeFetchResponse({text: () => Promise.resolve(transcript)}),
        );
      }
      return REAL_FETCH(input, init);
    });

  test('imports a YouTube watch URL from description + transcript, with the video URL as provenance', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const fetchSpy = mockYouTubeFetch(YT_PLAYER);
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id})),
            )
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.youtube.com/watch?v=jhTV68uWtbI'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(201);
    expect(responseBody(res).title).toBe('AI Parsed Pasta');
    // The parser received both the description (ingredients) and the
    // transcript (method).
    const parserText = JSON.stringify(anthropicCreateSpy.mock.calls);
    expect(parserText).toContain('1 bag corn pops');
    expect(parserText).toContain('Melt the butter and sugar');
    // Provenance is import_url with the video URL, author = channel.
    const provenanceCall = mockQuery.mock.calls.find(args =>
      args[0].includes('set provenance_source'),
    );
    expect(provenanceCall?.[1]?.[1]).toBe('import_url');
    expect(provenanceCall?.[1]?.[2]).toBe(
      'https://www.youtube.com/watch?v=jhTV68uWtbI',
    );
    expect(provenanceCall?.[1]?.[3]).toBe('Ken Click');
  });

  test('imports a youtu.be short link the same way', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const fetchSpy = mockYouTubeFetch(YT_PLAYER);
    nockAnthropicMessage(CLAUDE_RESPONSE);
    mockBillingMetered(mockQuery, 'plus');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
      .mockImplementation((async (sql, params) =>
        sql.startsWith('select id from ingredients')
          ? makeQueryResult(
              ((params?.[1] ?? []) as string[]).map(id => ({id})),
            )
          : makeQueryResult([makeRecipeDetailRow({title: 'AI Parsed Pasta'})])) as typeof mockQuery);
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://youtu.be/jhTV68uWtbI'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(201);
  });

  test('returns 422 saying the video has no transcript when there are no caption tracks', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const fetchSpy = mockYouTubeFetch({
      playabilityStatus: {status: 'OK'},
      videoDetails: {title: 'No captions', shortDescription: 'Ingredients only'},
    });
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.youtube.com/watch?v=jhTV68uWtbI'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(422);
    expect(responseBody(res).error).toContain('no transcript');
    expect(responseBody(res).error).not.toContain('find the recipe on that page');
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('returns 422 saying YouTube refused when the player is bot-walled', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const fetchSpy = mockYouTubeFetch({
      playabilityStatus: {status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you are not a bot'},
    });
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.youtube.com/shorts/jhTV68uWtbI'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(422);
    expect(responseBody(res).error).toContain('YouTube refused');
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });
  test('returns 402 when the AI quota is exhausted for a YouTube URL, without importing', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const fetchSpy = mockYouTubeFetch(YT_PLAYER);
    mockBillingPlan(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {calls: 999, period_start: '2026-10-01', allowed: false},
      ]),
    );
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.youtube.com/watch?v=jhTV68uWtbI'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(402);
    expect(responseBody(res).error).toBe('ai_quota_exhausted');
    expect(responseBody(res).message).toContain(
      'AI import quota exhausted for this month',
    );
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  test('refunds and rethrows when the YouTube fetch fails with an unexpected error', async () => {
    nockSupabaseGetUser('user-uuid-1');
    // The watch page's body stream fails while being read: not a
    // YouTubeImportError, so the route refunds the AI call and lets
    // the error escape as a server fault instead of a 422.
    const fetchSpy = spyOnGlobal('fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : '';
      if (url.includes('youtube.com/watch')) {
        return Promise.resolve(
          makeFetchResponse({
            text: () => Promise.reject(new Error('stream reset')),
          }),
        );
      }
      return REAL_FETCH(input, init);
    });
    mockBillingMetered(mockQuery, 'plus');
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    const res = await request(getApp())
      .post('/api/recipes/import/url')
      .set('Authorization', 'Bearer valid-token')
      .send({url: 'https://www.youtube.com/watch?v=jhTV68uWtbI'});
    fetchSpy.mockRestore();
    expect(res.status).toBe(500);
    expect(anthropicCreateSpy.mock.calls).toHaveLength(0);
  });

  // #1453: the served JSON-LD is an empty shell (name/times, no
  // ingredients or instructions); an inline script scrapes the
  // visible lists into the JSON-LD at render time, Webflow-style.
  const EMPTY_SHELL_HTML = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Miso Maple Butter French Toast","recipeYield":"4","prepTime":"PT10M","cookTime":"PT15M"}
</script>
<script>
document.addEventListener('DOMContentLoaded', () => {
  const node = document.querySelector('script[type="application/ld+json"]');
  const data = JSON.parse(node.textContent);
  data.recipeIngredient = [...document.querySelectorAll('.ingredients-list li')].map(li => li.textContent);
  data.recipeInstructions = [...document.querySelectorAll('.directions-list li')].map(li => ({text: li.textContent}));
  node.textContent = JSON.stringify(data);
});
</script></head>
<body>
<ul class="ingredients-list"><li>4 slices brioche</li><li>1 tbsp miso</li><li>2 tbsp maple syrup</li></ul>
<ol class="directions-list"><li>Whisk the miso and maple syrup into the butter.</li><li>Fry the brioche until golden.</li></ol>
</body></html>`;

  test(
    'imports an empty-shell recipe via the sandboxed render fallback (#1453)',
    async () => {
      nockSupabaseGetUser('user-uuid-1');
      nock('https://recipe.example.com')
        .get('/empty-shell')
        .reply(200, EMPTY_SHELL_HTML);
      mockSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/empty-shell'});
      expect(res.status).toBe(201);
    },
    30_000,
  );

  test(
    'returns the honest dynamic-load error when a shell cannot be rendered into a recipe (#1453)',
    async () => {
      const unrenderableShell = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Dynamic Toast","recipeYield":"4"}
</script></head>
<body><p>Come back with JavaScript for the recipe.</p></body></html>`;
      nockSupabaseGetUser('user-uuid-1');
      nock('https://recipe.example.com')
        .get('/unrenderable-shell')
        .reply(200, unrenderableShell);
      mockBillingPlan(mockQuery, 'plus');
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer <redacted>')
        .send({url: 'https://recipe.example.com/unrenderable-shell'});
      expect(res.status).toBe(422);
      expect(responseBody(res)).toEqual({
        error:
          "We found a recipe on that page, but it loads its ingredients and instructions dynamically, so we couldn't read them. Try pasting the recipe text instead.",
      });
    },
    30_000,
  );
});
