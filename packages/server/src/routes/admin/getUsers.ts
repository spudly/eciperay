import type {AdminUser, AdminUsersResponse} from '@eciperay/types';
import type {Request, Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';

type QueryFn = typeof defaultQuery;

type UserRow = {
  id: string;
  email: string;
  display_name: string | null;
  is_admin: boolean;
  is_internal_test: boolean;
  total_count: number;
};

const LIST_USERS_SQL = `
  select id, email, display_name, is_admin, is_internal_test,
         count(*) over() as total_count
  from users
  where ($1 = '' or email ilike '%' || $1 || '%' or display_name ilike '%' || $1 || '%')
  order by email asc
  limit $2 offset $3
`;

const COUNT_USERS_SQL = `
  select count(*)::int as total_count
  from users
  where ($1 = '' or email ilike '%' || $1 || '%' or display_name ilike '%' || $1 || '%')
`;

const MAX_ADMIN_USERS_PAGE_SIZE = 1000;

const parsePositiveInt = (value: unknown, fallback: number): number => {
  if (typeof value !== 'string') {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

export const toAdminUser = (
  row: Omit<UserRow, 'total_count'>,
): AdminUser => ({
  id: row.id,
  email: row.email,
  displayName: row.display_name,
  isAdmin: row.is_admin === true,
  isInternalTest: row.is_internal_test === true,
});

/**
 * GET /admin/users (#978): list/search users for the admin Users
 * page. Search matches email or display name (case-insensitive
 * substring); pagination is `page` (1-based) + `pageSize` query
 * params. The total comes from the window count on the page rows;
 * an empty page beyond the end still reports the true total via
 * the count query, so the response never claims total 0 for a
 * search that has results on earlier pages.
 */
export const getAdminUsers = async (
  req: Request,
  res: Response,
  queryFn: QueryFn,
) => {
  const search =
    typeof req.query['search'] === 'string' ? req.query['search'].trim() : '';
  const page = parsePositiveInt(req.query['page'], 1);
  const pageSize = Math.min(
    parsePositiveInt(req.query['pageSize'], 20),
    MAX_ADMIN_USERS_PAGE_SIZE,
  );
  const result = await queryFn<UserRow>(LIST_USERS_SQL, [
    search,
    pageSize,
    (page - 1) * pageSize,
  ]);
  let total = result.rows[0]?.total_count ?? 0;
  if (result.rows.length === 0 && page > 1) {
    const countResult = await queryFn<{total_count: number}>(
      COUNT_USERS_SQL,
      [search],
    );
    total = countResult.rows[0]?.total_count ?? 0;
  }
  const body: AdminUsersResponse = {
    users: result.rows.map(toAdminUser),
    total,
    page,
    pageSize,
  };
  res.json(body);
};
