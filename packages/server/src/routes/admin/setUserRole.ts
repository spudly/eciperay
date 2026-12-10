import type {AdminUserRoleResult} from '@eciperay/types';
import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {getParam} from '../../lib/getParam.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';

import {toAdminUser} from './getUsers.js';

type QueryFn = typeof defaultQuery;

/** The two role flags the admin Users page toggles (#978). */
type AdminRoleColumn = 'is_admin' | 'is_internal_test';

const UPDATE_SQL: Record<AdminRoleColumn, string> = {
  is_admin: `
    update users set is_admin = $2
    where id = $1
    returning id, email, display_name, is_admin, is_internal_test
  `,
  is_internal_test: `
    update users set is_internal_test = $2
    where id = $1
    returning id, email, display_name, is_admin, is_internal_test
  `,
};

const readRequestedValue = (req: AuthedRequest): boolean | null => {
  const body = (req.body ?? {}) as {value?: unknown};
  return typeof body.value === 'boolean' ? body.value : null;
};

/**
 * POST /admin/users/:userId/admin and
 * POST /admin/users/:userId/internal-test (#978): set or unset
 * exactly one role flag on the target user and return the updated
 * user. Each endpoint's SQL names only its own column, so a toggle
 * can never touch the other flag.
 *
 * Self-lockout (server-side, authoritative): an admin cannot
 * remove their OWN admin role — the request is rejected before
 * any update runs, so the flag is unchanged. (Granting yourself
 * admin is a no-op in practice: only admins reach this endpoint.)
 */
const setUserRole =
  (column: AdminRoleColumn) =>
  async (req: AuthedRequest, res: Response, queryFn: QueryFn) => {
    const value = readRequestedValue(req);
    if (value === null) {
      res.status(400).json({error: 'Request body must carry a boolean "value"'});
      return;
    }
    const targetId = getParam(req, 'userId');
    if (column === 'is_admin' && value === false && targetId === req.userId) {
      res
        .status(400)
        .json({error: 'You cannot remove your own admin role'});
      return;
    }
    const result = await queryFn(UPDATE_SQL[column], [targetId, value]);
    const row = result.rows[0];
    if (!row) {
      res.status(404).json({error: 'User not found'});
      return;
    }
    const body: AdminUserRoleResult = {
      user: toAdminUser(
        row as Parameters<typeof toAdminUser>[0],
      ),
    };
    res.json(body);
  };

export const setUserAdminRole = setUserRole('is_admin');
export const setUserInternalTestRole = setUserRole('is_internal_test');
