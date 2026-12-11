import type {
  AdminUserDeleteResult,
  AdminUserOwnedData,
} from '@eciperay/types';
import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {deleteAuthUser} from '../../lib/deleteAuthUser.js';
import {getParam} from '../../lib/getParam.js';
import {serverLog} from '../../lib/posthogLogs.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';

import {toAdminUser} from './getUsers.js';

type QueryFn = typeof defaultQuery;

type TargetRow = {
  id: string;
  supabase_uid: string;
  email: string;
  display_name: string | null;
  is_admin: boolean;
  is_internal_test: boolean;
};

type InventoryRow = {
  recipes: number;
  meals: number;
  meal_plans: number;
  share_grants_given: number;
  share_grants_received: number;
  family_grants_given: number;
  family_grants_received: number;
};

const LOAD_TARGET_SQL = `
  select id, supabase_uid, email, display_name, is_admin, is_internal_test
  from users
  where id = $1
`;

const INVENTORY_SQL = `
  select
    (select count(*)::int from recipes where user_id = $1) as recipes,
    (select count(*)::int from meals where user_id = $1) as meals,
    (select count(*)::int from meal_plans where user_id = $1) as meal_plans,
    (select count(*)::int from recipe_share_grants where user_id = $1) as share_grants_received,
    (select count(*)::int from recipe_share_grants rsg
       join recipes r on r.id = rsg.recipe_id
       where r.user_id = $1) as share_grants_given,
    (select count(*)::int from family_share_grants where owner_user_id = $1) as family_grants_given,
    (select count(*)::int from family_share_grants where recipient_user_id = $1) as family_grants_received
`;

const DELETE_USER_SQL = `delete from users where id = $1`;

const toOwnedData = (row: InventoryRow | undefined): AdminUserOwnedData => ({
  recipes: row?.recipes ?? 0,
  meals: row?.meals ?? 0,
  mealPlans: row?.meal_plans ?? 0,
  shareGrantsGiven: row?.share_grants_given ?? 0,
  shareGrantsReceived: row?.share_grants_received ?? 0,
  familyGrantsGiven: row?.family_grants_given ?? 0,
  familyGrantsReceived: row?.family_grants_received ?? 0,
});

/**
 * DELETE /admin/users/:userId (#1052): delete another user's
 * account. Steps, in order:
 *  1. Load the target; missing -> 404.
 *  2. Self-delete -> 400 before any other work (the setUserRole
 *     self-lockout pattern).
 *  3. Other-admin target -> 400; the admin role must be removed
 *     first via the existing role toggle.
 *  4. Inventory the target's owned data in one aggregate query.
 *  5. Real-content flag: not is_internal_test AND owns content
 *     (recipes + meals + meal plans > 0). Flagged accounts return
 *     409 with the inventory and delete nothing unless the body
 *     carries confirmRealContent: true.
 *  6. Delete the users row (cascades all owned data), then the
 *     Supabase auth identity via deleteAuthUser(target supabase_uid);
 *     an auth failure returns 502 (the deleteAccount semantics).
 *  7. Audit via serverLog: info on success, warn on the 409 path.
 */
export const deleteAdminUser = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const targetId = getParam(req, 'userId');
  const result = await queryFn<TargetRow>(LOAD_TARGET_SQL, [targetId]);
  const row = result.rows[0];
  if (!row) {
    res.status(404).json({error: 'User not found'});
    return;
  }
  if (targetId === req.userId) {
    res.status(400).json({error: 'You cannot delete your own account'});
    return;
  }
  // Captured before the admin guard below narrows `row.is_admin` to
  // `false`, which would make a later `=== true` comparison a type error.
  const targetIsAdmin = row.is_admin === true;
  if (targetIsAdmin) {
    res
      .status(400)
      .json({error: 'You cannot delete another admin account'});
    return;
  }

  const inventoryResult = await queryFn<InventoryRow>(INVENTORY_SQL, [
    targetId,
  ]);
  const ownedData = toOwnedData(inventoryResult.rows[0]);
  const flaggedRealContent =
    row.is_internal_test !== true &&
    ownedData.recipes + ownedData.meals + ownedData.mealPlans > 0;
  const body: AdminUserDeleteResult = {
    user: toAdminUser(row),
    ownedData,
    flaggedRealContent,
  };
  const confirmRealContent =
    ((req.body ?? {}) as {confirmRealContent?: unknown})
      .confirmRealContent === true;

  const auditAttributes = {
    actorId: req.userId,
    actorEmail: req.userEmail,
    targetId: row.id,
    targetEmail: row.email,
    targetIsAdmin,
    targetIsInternalTest: row.is_internal_test === true,
    confirmRealContent,
    ...ownedData,
  };

  if (flaggedRealContent && !confirmRealContent) {
    serverLog('warn', 'admin user deletion flagged real content', auditAttributes);
    res.status(409).json(body);
    return;
  }

  await queryFn(DELETE_USER_SQL, [targetId]);

  try {
    await deleteAuthUser(row.supabase_uid);
  } catch (error) {
    res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : 'Failed to delete authentication account',
    });
    return;
  }

  serverLog('info', 'admin user deleted', auditAttributes);
  res.json(body);
};
