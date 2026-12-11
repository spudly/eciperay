import type {User} from '@supabase/supabase-js';

import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {makeRecipeDetailRow} from '../test/fixtures/recipeRow.js';
import {createMockQuery} from '../test/mockQuery.js';

import {loadRecipesPageData} from './loadRecipesPageData.js';

const mockQuery = createMockQuery();

const authUser = {
  id: 'supabase-uid-1',
  email: 'cook@example.com',
} as unknown as User;

const publicRow = makeRecipeDetailRow({
  visibility: 'public',
  slug: 'pasta',
  user_id: 'owner-uuid',
  title: 'Public Dish',
});
const ownRow = makeRecipeDetailRow({
  visibility: 'private',
  slug: 'soup',
  user_id: 'local-user-1',
  title: 'My Dish',
});
const sharedRow = makeRecipeDetailRow({
  visibility: 'public',
  slug: 'salad',
  user_id: 'someone-else',
  title: 'Shared Dish',
});

const mockAllQueries = (isAdmin: boolean) => {
  mockQuery.mockImplementation(((sql: string) => {
    if (sql.includes('insert into users')) {
      return Promise.resolve(
        makeQueryResult([{id: 'local-user-1', is_admin: isAdmin}]),
      );
    }
    if (sql.includes('shared_via')) {
      return Promise.resolve(makeQueryResult([sharedRow]));
    }
    if (sql.includes('author_display_name')) {
      return Promise.resolve(makeQueryResult([publicRow]));
    }
    return Promise.resolve(makeQueryResult([ownRow]));
  }) as typeof mockQuery);
};

describe('loadRecipesPageData', () => {
  test('anonymous: only the discovery feed loads, signedIn is null', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([publicRow]));

    const data = await loadRecipesPageData(mockQuery, null);

    expect(data.signedIn).toBeNull();
    expect(data.discovery.map(item => item.title)).toEqual(['Public Dish']);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  test('signed-in: resolves the local user and loads own + shared first pages', async () => {
    mockAllQueries(true);

    const data = await loadRecipesPageData(mockQuery, authUser);

    expect(data.signedIn?.isAdmin).toBe(true);
    // No display_name/email on the upsert row: the avatar name
    // sources (#941) fall back to null and the auth email.
    expect(data.signedIn?.displayName).toBeNull();
    expect(data.signedIn?.email).toBe('cook@example.com');
    expect(data.signedIn?.own.map(item => item.title)).toEqual(['My Dish']);
    expect(data.signedIn?.shared.map(item => item.title)).toEqual([
      'Shared Dish',
    ]);
    expect(data.discovery.map(item => item.title)).toEqual(['Public Dish']);
    // The list queries run against the LOCAL user id from the upsert,
    // with the client's first-page size (20).
    const listCalls = mockQuery.mock.calls.filter(
      ([sql]) =>
        !String(sql).includes('insert into users') &&
        !String(sql).includes('where supabase_uid = $1'),
    );
    for (const [, values] of listCalls) {
      expect(values).toContain(20);
    }
    const ownCall = listCalls.find(
      ([, values]) => Array.isArray(values) && values[0] === 'local-user-1',
    );
    expect(ownCall).toBeDefined();
  });

  test('signed-in: display name and email come from the user record (#941)', async () => {
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('insert into users')) {
        return Promise.resolve(
          makeQueryResult([
            {
              id: 'local-user-1',
              is_admin: false,
              display_name: 'Stephen Sorensen',
              email: 'stephen@example.com',
            },
          ]),
        );
      }
      if (sql.includes('shared_via')) {
        return Promise.resolve(makeQueryResult([sharedRow]));
      }
      if (sql.includes('author_display_name')) {
        return Promise.resolve(makeQueryResult([publicRow]));
      }
      return Promise.resolve(makeQueryResult([ownRow]));
    }) as typeof mockQuery);

    const data = await loadRecipesPageData(mockQuery, authUser);

    expect(data.signedIn?.displayName).toBe('Stephen Sorensen');
    expect(data.signedIn?.email).toBe('stephen@example.com');
  });

  test('signed-in non-admin: isAdmin is false', async () => {
    mockAllQueries(false);

    const data = await loadRecipesPageData(mockQuery, authUser);

    expect(data.signedIn?.isAdmin).toBe(false);
  });

  test('an authenticated user with no email falls back to anonymous data', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([publicRow]));
    const noEmailUser = {id: 'supabase-uid-2'} as unknown as User;

    const data = await loadRecipesPageData(mockQuery, noEmailUser);

    expect(data.signedIn).toBeNull();
    expect(data.discovery).toHaveLength(1);
  });
});

describe('loadRecipesPageData user resolution failure', () => {
  test('throws when the upsert returns no user row (mirrors requireAuth)', async () => {
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('insert into users')) {
        return Promise.resolve(makeQueryResult([]));
      }
      return Promise.resolve(makeQueryResult([publicRow]));
    }) as typeof mockQuery);

    await expect(loadRecipesPageData(mockQuery, authUser)).rejects.toThrow(
      'Failed to resolve user record',
    );
  });
});
