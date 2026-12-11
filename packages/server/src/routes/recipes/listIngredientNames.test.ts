import request from 'supertest';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {responseBody} from '../../test/responseBody.js';

import {LIST_INGREDIENT_NAMES_SQL} from './sqlConstants.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

describe('GET /recipes/ingredient-names (#794 tranche 3)', () => {
  test('returns the distinct ingredient names for the signed-in user', async () => {
    nockSupabaseGetUser('user-uuid-1');
    mockQuery.mockResolvedValue(
      makeQueryResult([{name: 'chicken'}, {name: 'garlic'}, {name: 'rice'}]),
    );

    const res = await request(getApp())
      .get('/api/recipes/ingredient-names')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual(['chicken', 'garlic', 'rice']);
    expect(mockQuery).toHaveBeenCalledWith(LIST_INGREDIENT_NAMES_SQL, [
      'user-uuid-1',
    ]);
  });

  test('requires authentication', async () => {
    const res = await request(getApp()).get('/api/recipes/ingredient-names');
    expect(res.status).toBe(401);
  });

  test('the SQL scopes to own, shared, and visible saved recipes only', () => {
    // Own recipes.
    expect(LIST_INGREDIENT_NAMES_SQL).toContain('r.user_id = $1');
    // Shared with the requester, per-recipe and family grants.
    expect(LIST_INGREDIENT_NAMES_SQL).toContain('recipe_share_grants');
    expect(LIST_INGREDIENT_NAMES_SQL).toContain('family_share_grants');
    // Saved recipes contribute only while public (the tranche-1
    // saved-list visibility guard, reduced to the cases not already
    // covered by the own/shared branches above).
    expect(LIST_INGREDIENT_NAMES_SQL).toContain('saved_recipes');
    expect(LIST_INGREDIENT_NAMES_SQL).toContain("r.visibility = 'public'");
    // Heading rows and blank names are not ingredients.
    expect(LIST_INGREDIENT_NAMES_SQL).toContain("= 'ingredient'");
    expect(LIST_INGREDIENT_NAMES_SQL).toContain("btrim(i.name) <> ''");
    // Alphabetical, case-insensitive — the picker renders it as-is.
    expect(LIST_INGREDIENT_NAMES_SQL).toContain('order by lower(i.name) asc');
    expect(LIST_INGREDIENT_NAMES_SQL).toContain('select i.name');
    // GROUP BY dedupes; SELECT DISTINCT + ORDER BY lower(i.name) is
    // invalid Postgres (42P10) and 500'd in production (#1090).
    expect(LIST_INGREDIENT_NAMES_SQL).toContain('group by i.name');
    expect(LIST_INGREDIENT_NAMES_SQL).not.toContain('distinct');
  });
});
