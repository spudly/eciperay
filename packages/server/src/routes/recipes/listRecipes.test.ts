import request from 'supertest';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {responseBody} from '../../test/responseBody.js';

import {
  DEFAULT_RECIPE_LIST_LIMIT,
  MAX_RECIPE_LIST_LIMIT,
  parseListParams,
} from './listRecipes.js';
import {EMPTY_SEARCH_QUERY, parseSearchSyntax} from './searchQuery.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

const emptyFilterBinds = [null, null, null, null, null, null, null];

const defaultParsedListParams = {
  limit: DEFAULT_RECIPE_LIST_LIMIT,
  offset: 0,
  search: null,
  searchQuery: EMPTY_SEARCH_QUERY,
  ingredient: null,
  minCalories: null,
  maxCalories: null,
  minProteinG: null,
  maxProteinG: null,
  minSatiety: null,
  maxSatiety: null,
  sort: 'newest' as const,
  sortDir: 'desc' as const,
};

describe('parseListParams', () => {
  test('defaults limit, offset, and search', () => {
    expect(parseListParams({query: {}})).toEqual(defaultParsedListParams);
  });

  test('parses search and caps limit', () => {
    expect(
      parseListParams({
        query: {search: '  pasta  ', limit: '9999', offset: '5'},
      }),
    ).toEqual({
      ...defaultParsedListParams,
      limit: MAX_RECIPE_LIST_LIMIT,
      offset: 5,
      search: 'pasta',
      searchQuery: parseSearchSyntax('pasta'),
      // A search with no explicit sort defaults to relevance (#612).
      sort: 'relevance',
    });
  });

  test('ignores blank and non-string search values', () => {
    expect(parseListParams({query: {search: '   '}}).search).toBeNull();
    expect(parseListParams({query: {search: 123}}).search).toBeNull();
  });

  test('falls back for invalid limit and offset', () => {
    expect(parseListParams({query: {limit: 'bad', offset: '-1'}})).toEqual(
      defaultParsedListParams,
    );
  });

  test('parses the title sort for the A–Z browse mode (#794 tranche 3)', () => {
    expect(
      parseListParams({query: {sort: 'title', sortDir: 'asc'}}),
    ).toMatchObject({sort: 'title', sortDir: 'asc'});
  });

  test('parses nutrition and sort filters', () => {
    expect(
      parseListParams({
        query: {
          ingredient: 'chicken',
          minCalories: '100',
          maxSatiety: '80',
          sort: 'satiety',
          sortDir: 'asc',
        },
      }),
    ).toMatchObject({
      ingredient: 'chicken',
      minCalories: 100,
      maxSatiety: 80,
      sort: 'satiety',
      sortDir: 'asc',
    });
  });
});

describe('GET /recipes', () => {
  test('returns 200 with recipe list', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'recipe-uuid-1',
          visibility: 'private',
          slug: 'test-recipe',
          content_revision: 1,
          cloned_from_recipe_id: null,
          title: 'Test Recipe',
          description: 'A test recipe',
          servings: 4,
          prep_time_min: 15,
          cook_time_min: 30,
          image_url: null,
          star_rating: null,
          source_url: null,
          active_version_id: 'version-uuid-1',
          version_id: 'version-uuid-1',
          version_number: 1,
          created_via: 'manual',
          created_at: '2024-01-01T00:00:00.000Z',
          updated_at: '2024-01-01T00:00:00.000Z',
          tags: [],
          calories: null,
          protein_g: null,
          carbs_g: null,
          fat_g: null,
          fiber_g: null,
          sugar_g: null,
          sodium_mg: null,
          prepared_weight_g: null,
          satiety_score: null,
          nutrition_status: null,
          nutrition_disclaimer: null,
          nutrition_updated_at: null,
          community_rating_average: null,
          community_rating_count: 0,
        },
      ]),
    );
    const res = await request(getApp())
      .get('/api/recipes')
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    expect(responseBody(res)).toHaveLength(1);
    expect(responseBody(res)[0]).toMatchObject({
      title: 'Test Recipe',
      imageUrl: null,
      cookTimeMin: 30,
      totalTimeMin: null,
    });
    expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [
      'user-uuid-1',
      DEFAULT_RECIPE_LIST_LIMIT,
      0,
      ...emptyFilterBinds,
    ]);
  });

  test('passes search to the query', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .get('/api/recipes')
      .query({search: 'pasta'})
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [
      'user-uuid-1',
      DEFAULT_RECIPE_LIST_LIMIT,
      0,
      ...emptyFilterBinds,
      // Search condition: LIKE pattern + raw word for fuzzy similarity.
      '%pasta%',
      'pasta',
      // Relevance score (the default sort while searching, #612): pattern,
      // whole-word regex, raw word.
      '%pasta%',
      String.raw`\ypasta\y`,
      'pasta',
    ]);
    const sql = mockQuery.mock.calls.at(-1)?.[0];
    expect(sql).toContain('similarity(rv.title, $12::text)');
    expect(sql).toContain('desc, rv.updated_at desc, rv.id desc');
  });

  test('sort=title orders by case-insensitive title (#794 tranche 3)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .get('/api/recipes')
      .query({sort: 'title', sortDir: 'asc'})
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    const sql = mockQuery.mock.calls.at(-1)?.[0];
    expect(sql).toContain('order by lower(rv.title) asc, rv.id asc');
  });

  test('a typo search compiles to the similarity condition (#612)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .get('/api/recipes')
      .query({search: 'chiken'})
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    const sql = mockQuery.mock.calls.at(-1)?.[0];
    expect(sql).toContain('similarity(rv.title, $12::text) > 0.3');
    expect(sql).toContain('similarity(ing.word, $12::text) > 0.3');
  });

  test('an explicit sort with a search still orders by that sort (#612)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .get('/api/recipes')
      .query({search: 'pasta', sort: 'newest'})
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    const sql = mockQuery.mock.calls.at(-1)?.[0];
    expect(sql).toContain('order by rv.updated_at desc, rv.id desc');
    expect(sql).not.toContain('~*');
    // Only the search condition's own fuzzy bind is present.
    expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [
      'user-uuid-1',
      DEFAULT_RECIPE_LIST_LIMIT,
      0,
      ...emptyFilterBinds,
      '%pasta%',
      'pasta',
    ]);
  });

  test('passes a multi-word search to the query as per-word patterns (#611)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .get('/api/recipes')
      .query({search: 'First Soup'})
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [
      'user-uuid-1',
      DEFAULT_RECIPE_LIST_LIMIT,
      0,
      ...emptyFilterBinds,
      // Per word: LIKE pattern + raw fuzzy word; then the relevance
      // score's pattern / whole-word / raw binds per word (#612).
      '%First%',
      'First',
      '%Soup%',
      'Soup',
      '%First%',
      String.raw`\yFirst\y`,
      'First',
      '%Soup%',
      String.raw`\ySoup\y`,
      'Soup',
    ]);
  });

  test('searches free words across title, description, and ingredients (#611)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .get('/api/recipes')
      .query({search: 'First Soup'})
      .set('Authorization', 'Bearer <redacted>');
    expect(res.status).toBe(200);
    const sql = mockQuery.mock.calls.at(-1)?.[0];
    // Each word compiles to its own parameterized condition that may match
    // the title, the description, or an ingredient name (#611 broadening
    // the #385 word-by-word title rule).
    expect(sql).toContain(String.raw`rv.title ilike $11 escape '\'`);
    expect(sql).toContain("coalesce(rv.description, '') ilike $11");
    expect(sql).toContain('exists (select 1 from ingredients i');
    // $12 is the first word's raw fuzzy bind; the second word's pattern
    // follows at $13 (#612).
    expect(sql).toContain(String.raw`rv.title ilike $13 escape '\'`);
  });

  test('returns 400 for invalid sort or sortDir', async () => {
    nockSupabaseGetUser('user-uuid-1');
    const badSort = await request(getApp())
      .get('/api/recipes')
      .query({sort: 'popular'})
      .set('Authorization', 'Bearer valid-token');
    expect(badSort.status).toBe(400);
    expect(responseBody(badSort).error).toMatch(/sort/i);

    nockSupabaseGetUser('user-uuid-1');
    const badDir = await request(getApp())
      .get('/api/recipes')
      .query({sortDir: 'sideways'})
      .set('Authorization', 'Bearer valid-token');
    expect(badDir.status).toBe(400);
    expect(responseBody(badDir).error).toMatch(/sortDir/i);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('passes limit and offset query params', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    const res = await request(getApp())
      .get('/api/recipes?limit=500&offset=40')
      .set('Authorization', 'Bearer valid-token');
    expect(res.status).toBe(200);
    expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [
      'user-uuid-1',
      500,
      40,
      ...emptyFilterBinds,
    ]);
  });

  test('caps limit at 500', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));
    await request(getApp())
      .get('/api/recipes?limit=9999')
      .set('Authorization', 'Bearer valid-token');
    expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [
      'user-uuid-1',
      500,
      0,
      ...emptyFilterBinds,
    ]);
  });

  test('returns 401 without auth token', async () => {
    const res = await request(getApp()).get('/api/recipes');
    expect(res.status).toBe(401);
  });

  test('returns 401 when token is invalid', async () => {
    const {nockSupabaseGetUserError} =
      await import('../../test/mockNockSupabase.js');
    nockSupabaseGetUserError();
    const res = await request(getApp())
      .get('/api/recipes')
      .set('Authorization', 'Bearer bad-token');
    expect(res.status).toBe(401);
  });
});
