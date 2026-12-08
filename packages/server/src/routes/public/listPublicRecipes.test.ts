import request from 'supertest';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {
  DEFAULT_RECIPE_LIST_LIMIT,
  MAX_RECIPE_LIST_LIMIT,
} from '../recipes/listRecipes.js';
import {
  buildSearchQuerySql,
  parseSearchSyntax,
  relevanceScoreSql,
} from '../recipes/listFilterParams.js';
import {buildListPublicRecipesSql} from '../recipes/sqlConstants.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

const emptyFilterBinds = [null, null, null, null, null, null, null];

describe('GET /public/recipes', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('returns public discovery results without authentication', async () => {
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'recipe-public-1',
          slug: 'public-pasta',
          visibility: 'public',
          title: 'Public Pasta',
          description: 'A shared recipe',
          servings: 4,
          prep_time_min: 10,
          cook_time_min: 20,
          image_url: 'https://cdn.example/pasta.jpg',
          updated_at: '2024-01-02T00:00:00.000Z',
          author_display_name: 'Chef Alex',
          tags: [{id: 'tag-1', name: 'Dinner', color: '#6366f1'}],
          calories: null,
          protein_g: null,
          carbs_g: null,
          fat_g: null,
          fiber_g: null,
          sugar_g: null,
          sodium_mg: null,
          prepared_weight_g: null,
          satiety_score: 72,
          nutrition_status: 'ready',
          nutrition_disclaimer: null,
          nutrition_updated_at: null,
          community_rating_average: 4.5,
          community_rating_count: 2,
        },
      ]),
    );

    const res = await request(getApp()).get('/api/public/recipes');

    expect(res.status).toBe(200);
    expect(responseBody(res)).toHaveLength(1);
    expect(responseBody(res)[0]).toEqual({
      id: 'recipe-public-1',
      slug: 'public-pasta',
      title: 'Public Pasta',
      description: 'A shared recipe',
      servings: 4,
      yieldText: null,
      prepTimeMin: 10,
      cookTimeMin: 20,
      totalTimeMin: null,
      imageUrl: 'https://cdn.example/pasta.jpg',
      visibility: 'public',
      authorDisplayName: 'Chef Alex',
      updatedAt: '2024-01-02T00:00:00.000Z',
      tags: [{id: 'tag-1', name: 'Dinner', color: '#6366f1'}],
      satietyScore: 72,
      nutritionStatus: 'ready',
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
      fiberG: null,
      communityRating: {average: 4.5, count: 2, hasStaleRatings: false},
    });
    expect(mockQuery).toHaveBeenCalledWith(buildListPublicRecipesSql('newest', 'desc'), [
      DEFAULT_RECIPE_LIST_LIMIT,
      0,
      ...emptyFilterBinds,
    ]);
  });

  test('passes search, pagination, and sort query params', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp()).get(
      '/api/public/recipes?search=pasta&limit=25&offset=10&sort=rating',
    );

    expect(res.status).toBe(200);
    expect(mockQuery).toHaveBeenCalledWith(
      buildListPublicRecipesSql(
        'rating',
        'desc',
        buildSearchQuerySql(parseSearchSyntax('pasta'), 10, 'public').sql,
      ),
      // Explicit sort=rating wins over the relevance default (#612); the
      // search binds are the LIKE pattern plus the raw fuzzy word.
      [25, 10, ...emptyFilterBinds, '%pasta%', 'pasta'],
    );
  });

  test('a search with no explicit sort uses the relevance default (#612)', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp()).get(
      '/api/public/recipes?search=pasta',
    );

    expect(res.status).toBe(200);
    const baseBinds = [DEFAULT_RECIPE_LIST_LIMIT, 0, ...emptyFilterBinds];
    const compiled = buildSearchQuerySql(
      parseSearchSyntax('pasta'),
      baseBinds.length + 1,
      'public',
    );
    const relevance = relevanceScoreSql(
      parseSearchSyntax('pasta'),
      baseBinds.length + compiled.values.length + 1,
    );
    expect(mockQuery).toHaveBeenCalledWith(
      buildListPublicRecipesSql(
        'relevance',
        'desc',
        compiled.sql,
        relevance.sql,
      ),
      [...baseBinds, ...compiled.values, ...relevance.values],
    );
  });

  test('authenticated requests exclude the viewer hard-hidden recipes (#794)', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp())
      .get('/api/public/recipes')
      .set('Authorization', 'Bearer test-token');

    expect(res.status).toBe(200);
    // The hide exclusion binds the viewer id after the filter binds
    // (limit, offset, 7 filter binds → $10) and the SQL names
    // recipe_disinterest; anonymous requests above keep the unextended
    // SQL and binds exactly.
    const expectedSql = buildListPublicRecipesSql('newest', 'desc', '', '(0)', 10);
    expect(expectedSql).toContain('recipe_disinterest');
    expect(expectedSql).toContain('rd.user_id = $10');
    expect(mockQuery).toHaveBeenCalledWith(expectedSql, [
      DEFAULT_RECIPE_LIST_LIMIT,
      0,
      ...emptyFilterBinds,
      'user-uuid-1',
    ]);
  });

  test('anonymous SQL carries no hide exclusion (#794)', () => {
    expect(buildListPublicRecipesSql('newest', 'desc')).not.toContain(
      'recipe_disinterest',
    );
  });

  test('caps limit at 500', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([]));
    await request(getApp()).get('/api/public/recipes?limit=9999');
    expect(mockQuery).toHaveBeenCalledWith(buildListPublicRecipesSql('newest', 'desc'), [
      MAX_RECIPE_LIST_LIMIT,
      0,
      ...emptyFilterBinds,
    ]);
  });


  test('leaves search conditions to the compiled search query (#611)', () => {
    // With no search terms the builder adds no search conditions; the
    // endpoint appends the parsed query's conditions instead.
    expect(buildListPublicRecipesSql('newest', 'desc')).not.toContain('search_token');
  });

  test('returns 400 for invalid sort', async () => {
    const res = await request(getApp()).get('/api/public/recipes?sort=popular');
    expect(res.status).toBe(400);
    expect(responseBody(res).error).toMatch(/sort/i);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('returns 400 for invalid sortDir', async () => {
    const badDir = await request(getApp()).get(
      '/api/public/recipes?sortDir=sideways',
    );
    expect(badDir.status).toBe(400);
    expect(responseBody(badDir).error).toMatch(/sortDir/i);

    expect(mockQuery).not.toHaveBeenCalled();
  });
});
