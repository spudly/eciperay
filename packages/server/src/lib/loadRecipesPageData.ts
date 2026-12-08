import type {PublicRecipeDiscoveryItem, RecipeDetail} from '@eciperay/types';
import type {User} from '@supabase/supabase-js';

import {query as defaultQuery} from '../db/query.js';
import {
  buildSearchQuerySql,
  filterBindValues,
  parseRecipeListFilterParams,
} from '../routes/recipes/listFilterParams.js';
import {
  buildListRecipesSql,
  buildListSharedWithMeSql,
} from '../routes/recipes/sqlConstants.js';

import {loadPublicRecipes} from './loadPublicRecipes.js';
import {mapRowToRecipeListItem} from './mapRowToRecipeDetail.js';
import {upsertUserRecord} from './upsertUser.js';

type QueryFn = typeof defaultQuery;

/**
 * Everything the /recipes SSR render needs (#793): the public discovery
 * first page (always — it is the anonymous page and the signed-in page's
 * discovery section alike), plus, for a signed-in viewer, the first
 * pages of their own recipes and shared-with-me and their admin flag.
 */
export type RecipesPageData = {
  discovery: PublicRecipeDiscoveryItem[];
  signedIn: {
    own: RecipeDetail[];
    shared: RecipeDetail[];
    isAdmin: boolean;
    /** Display name from the user record — the shell avatar name (#941). */
    displayName: string | null;
    /** Account email — the shell avatar name's fallback (#941). */
    email: string;
  } | null;
};

type ListScope = 'mine' | 'shared';

/**
 * One signed-in list's first page, loaded through the exact SQL builders
 * and first-page params the JSON handlers use (listRecipes /
 * listSharedWithMe with the client's RECIPE_LIST_PAGE_SIZE = 20, sort
 * newest), so the server-rendered first paint and the client's first
 * query agree row for row.
 */
const loadSignedInList = async (
  queryFn: QueryFn,
  userId: string,
  scope: ListScope,
): Promise<RecipeDetail[]> => {
  const params = parseRecipeListFilterParams({query: {limit: '20'}});
  /* c8 ignore next 3 -- the hardcoded first-page params always parse to a valid sort, so this guard cannot fire from this caller */
  if (params.sort === 'invalid' || params.sortDir === 'invalid') {
    return [];
  }
  const baseValues = [
    userId,
    params.limit,
    params.offset,
    ...filterBindValues(params),
  ];
  const searchQuerySql = buildSearchQuerySql(
    params.searchQuery,
    baseValues.length + 1,
    scope,
  );
  // The first-page params never sort by relevance, so the handlers'
  // relevance term is its constant '(0)' here.
  const sql =
    scope === 'mine'
      ? buildListRecipesSql(
          params.sort,
          params.sortDir,
          searchQuerySql.sql,
          '(0)',
        )
      : buildListSharedWithMeSql(
          params.sort,
          params.sortDir,
          searchQuerySql.sql,
          '(0)',
        );
  const result = await queryFn(sql, [
    ...baseValues,
    ...searchQuerySql.values,
  ]);
  return result.rows.map(row =>
    mapRowToRecipeListItem(
      row as Parameters<typeof mapRowToRecipeListItem>[0],
    ),
  );
};

/**
 * Load the /recipes page data for one request. `authUser` is the
 * validated Supabase user from the session-cookie lookup (null for an
 * anonymous request). The Supabase user is mapped to the local user id
 * exactly as requireAuth does — the same upsert — whose row also
 * carries the `is_admin` flag the /auth/me handler computes, so SSR
 * personalization and the API agree on identity and on the admin-only
 * Tags nav item.
 */
export const loadRecipesPageData = async (
  queryFn: QueryFn = defaultQuery,
  authUser: User | null = null,
): Promise<RecipesPageData> => {
  const discovery = await loadPublicRecipes(queryFn);
  if (!authUser) {
    return {discovery, signedIn: null};
  }
  const email = authUser.email ?? '';
  if (!email) {
    // requireAuth answers 400 for an authenticated user with no email;
    // the SSR equivalent is to render the anonymous page rather than
    // personalize under an unresolved identity.
    return {discovery, signedIn: null};
  }
  const result = await upsertUserRecord(
    {supabaseUid: authUser.id, email, displayName: null},
    queryFn,
  );
  const row = result.rows[0] as
    | {
        id: string;
        is_admin?: boolean;
        display_name?: string | null;
        email?: string | null;
      }
    | undefined;
  if (!row) {
    throw new Error('Failed to resolve user record');
  }
  const [own, shared] = await Promise.all([
    loadSignedInList(queryFn, row.id, 'mine'),
    loadSignedInList(queryFn, row.id, 'shared'),
  ]);
  return {
    discovery,
    signedIn: {
      own,
      shared,
      isAdmin: row.is_admin === true,
      displayName: row.display_name ?? null,
      email: row.email ?? email,
    },
  };
};
