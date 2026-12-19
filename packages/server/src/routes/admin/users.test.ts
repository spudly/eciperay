import {jest} from '@jest/globals';
import request from 'supertest';

const mockDeleteAuthUser = jest.fn<() => Promise<void>>();
const mockServerLog = jest.fn();

jest.unstable_mockModule('../../lib/deleteAuthUser.js', () => ({
  deleteAuthUser: mockDeleteAuthUser,
}));

jest.unstable_mockModule('../../lib/posthogLogs.js', () => ({
  serverLog: mockServerLog,
  initPostHogLogs: jest.fn(),
  shutdownPostHogLogs: jest.fn(),
}));

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {responseBody} from '../../test/responseBody.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});
const AUTH = 'Bearer <redacted>';

const CALLER_ID = 'admin-uuid-1';
const TARGET_ID = 'target-uuid-2';

type FakeUser = {
  id: string;
  supabase_uid: string;
  email: string;
  display_name: string | null;
  is_admin: boolean;
  is_internal_test: boolean;
};

type FakeInventory = {
  recipes: number;
  meals: number;
  meal_plans: number;
  share_grants_given: number;
  share_grants_received: number;
  family_grants_given: number;
  family_grants_received: number;
};

const makeInventory = (
  overrides: Partial<FakeInventory> = {},
): FakeInventory => ({
  recipes: 0,
  meals: 0,
  meal_plans: 0,
  share_grants_given: 0,
  share_grants_received: 0,
  family_grants_given: 0,
  family_grants_received: 0,
  ...overrides,
});

const makeUser = (overrides: Partial<FakeUser> = {}): FakeUser => ({
  id: TARGET_ID,
  supabase_uid: 'target-supabase-uid',
  email: 'target@example.com',
  display_name: 'Target User',
  is_admin: false,
  is_internal_test: false,
  ...overrides,
});

/**
 * SQL-routing mock for the admin user routes (#978): requireAuth's
 * upsert resolves the caller, requireAdmin's lookup answers from
 * `callerIsAdmin`, the list query returns `listRows` (recording its
 * params), and the role updates apply ONLY the named column to the
 * fake target row — so a test can prove a toggle flips exactly the
 * intended flag.
 */
const routeQueries = (opts: {
  callerIsAdmin?: boolean;
  listRows?: (FakeUser & {total_count: number})[];
  countTotal?: number;
  countEmpty?: boolean;
  target?: FakeUser | null;
  inventory?: FakeInventory;
  inventoryEmpty?: boolean;
}) => {
  const calls: {text: string; params?: unknown[]}[] = [];
  const target = opts.target === undefined ? makeUser() : opts.target;
  mockQuery.mockImplementation(((text: string, params?: unknown[]) => {
    calls.push({text, params});
    if (text.includes('insert into users')) {
      return Promise.resolve(makeQueryResult([{id: CALLER_ID}]));
    }
    if (text.includes('select is_admin from users')) {
      return Promise.resolve(
        makeQueryResult([{is_admin: opts.callerIsAdmin ?? true}]),
      );
    }
    if (text.includes('supabase_uid')) {
      return Promise.resolve(
        makeQueryResult(target ? [target] : []),
      );
    }
    if (text.includes('family_share_grants')) {
      return Promise.resolve(
        makeQueryResult(
          opts.inventoryEmpty ? [] : [opts.inventory ?? makeInventory()],
        ),
      );
    }
    if (text.includes('delete from users')) {
      return Promise.resolve(makeQueryResult([]));
    }
    if (text.includes('count(*) over()')) {
      return Promise.resolve(makeQueryResult(opts.listRows ?? []));
    }
    if (text.includes('count(*)::int')) {
      return Promise.resolve(
        makeQueryResult(
          opts.countEmpty ? [] : [{total_count: opts.countTotal ?? 0}],
        ),
      );
    }
    if (text.includes('update users set is_admin')) {
      if (!target) {
        return Promise.resolve(makeQueryResult([]));
      }
      target.is_admin = params?.[1] as boolean;
      return Promise.resolve(makeQueryResult([target]));
    }
    if (text.includes('update users set is_internal_test')) {
      if (!target) {
        return Promise.resolve(makeQueryResult([]));
      }
      target.is_internal_test = params?.[1] as boolean;
      return Promise.resolve(makeQueryResult([target]));
    }
    return Promise.resolve(makeQueryResult([]));
  }) as typeof mockQuery);
  return {calls, target};
};

const listCalls = (calls: {text: string; params?: unknown[]}[]) =>
  calls.filter(call => call.text.includes('count(*) over()'));
const updateCalls = (calls: {text: string; params?: unknown[]}[]) =>
  calls.filter(call => call.text.includes('update users set'));
const deleteCalls = (calls: {text: string; params?: unknown[]}[]) =>
  calls.filter(call => call.text.includes('delete from users'));

describe('GET /admin/users (#978)', () => {
  test('lists users with the DS page fields and the window total', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({
      listRows: [
        {...makeUser(), total_count: 2},
        {
          ...makeUser({
            id: 'user-3',
            email: 'plain@example.com',
            display_name: null,
            is_admin: true,
            is_internal_test: true,
          }),
          total_count: 2,
        },
      ],
    });
    const res = await request(getApp())
      .get('/api/admin/users')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual({
      users: [
        {
          id: TARGET_ID,
          email: 'target@example.com',
          displayName: 'Target User',
          isAdmin: false,
          isInternalTest: false,
        },
        {
          id: 'user-3',
          email: 'plain@example.com',
          displayName: null,
          isAdmin: true,
          isInternalTest: true,
        },
      ],
      total: 2,
      page: 1,
      pageSize: 20,
    });
    expect(listCalls(calls)[0]?.params).toEqual(['', 20, 0]);
  });

  test('passes search and pagination through to the query', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({
      listRows: [{...makeUser(), total_count: 3}],
    });
    const res = await request(getApp())
      .get('/api/admin/users?search=%20mel%20&page=2&pageSize=2')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).total).toBe(3);
    expect(responseBody(res).page).toBe(2);
    expect(responseBody(res).pageSize).toBe(2);
    expect(listCalls(calls)[0]?.params).toEqual(['mel', 2, 2]);
  });

  test('falls back to defaults for invalid paging and caps pageSize', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({listRows: []});
    const res = await request(getApp())
      .get('/api/admin/users?page=abc&pageSize=-1')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual({
      users: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
    expect(listCalls(calls)[0]?.params).toEqual(['', 20, 0]);

    nockSupabaseGetUser(CALLER_ID);
    const capped = routeQueries({listRows: []});
    const res2 = await request(getApp())
      .get('/api/admin/users?pageSize=5000')
      .set('Authorization', AUTH);
    expect(res2.status).toBe(200);
    expect(responseBody(res2).pageSize).toBe(1000);
    expect(listCalls(capped.calls)[0]?.params).toEqual(['', 1000, 0]);
  });

  test('reports the true total for an empty page beyond the end', async () => {
    nockSupabaseGetUser(CALLER_ID);
    routeQueries({listRows: [], countTotal: 5});
    const res = await request(getApp())
      .get('/api/admin/users?page=3&pageSize=2')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual({
      users: [],
      total: 5,
      page: 3,
      pageSize: 2,
    });
  });

  test('treats a repeated search param as no search, and an empty count as 0', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({listRows: [], countEmpty: true});
    const res = await request(getApp())
      .get('/api/admin/users?search=a&search=b&page=3')
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).total).toBe(0);
    expect(listCalls(calls)[0]?.params).toEqual(['', 20, 40]);
  });

  test('rejects a non-admin caller with 403', async () => {
    nockSupabaseGetUser(CALLER_ID);
    routeQueries({callerIsAdmin: false});
    const res = await request(getApp())
      .get('/api/admin/users')
      .set('Authorization', AUTH);
    expect(res.status).toBe(403);
  });

  test('rejects an unauthenticated caller with 401', async () => {
    const res = await request(getApp()).get('/api/admin/users');
    expect(res.status).toBe(401);
  });
});

describe('POST /admin/users/:userId role toggles (#978)', () => {
  test('granting admin flips only is_admin', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({is_internal_test: true});
    routeQueries({target});
    const res = await request(getApp())
      .post(`/api/admin/users/${TARGET_ID}/admin`)
      .set('Authorization', AUTH)
      .send({value: true});
    expect(res.status).toBe(200);
    expect(responseBody(res).user).toEqual({
      id: TARGET_ID,
      email: 'target@example.com',
      displayName: 'Target User',
      isAdmin: true,
      isInternalTest: true,
    });
    expect(target.is_admin).toBe(true);
    expect(target.is_internal_test).toBe(true);
  });

  test('removing admin from another user flips only is_admin', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({is_admin: true});
    routeQueries({target});
    const res = await request(getApp())
      .post(`/api/admin/users/${TARGET_ID}/admin`)
      .set('Authorization', AUTH)
      .send({value: false});
    expect(res.status).toBe(200);
    expect(responseBody(res).user.isAdmin).toBe(false);
    expect(target.is_admin).toBe(false);
  });

  test('granting QA flips only is_internal_test', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({is_admin: true});
    routeQueries({target});
    const res = await request(getApp())
      .post(`/api/admin/users/${TARGET_ID}/internal-test`)
      .set('Authorization', AUTH)
      .send({value: true});
    expect(res.status).toBe(200);
    expect(responseBody(res).user).toEqual({
      id: TARGET_ID,
      email: 'target@example.com',
      displayName: 'Target User',
      isAdmin: true,
      isInternalTest: true,
    });
    expect(target.is_admin).toBe(true);
    expect(target.is_internal_test).toBe(true);
  });

  test('removing QA from the caller themself is allowed', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({id: CALLER_ID, is_internal_test: true});
    routeQueries({target});
    const res = await request(getApp())
      .post(`/api/admin/users/${CALLER_ID}/internal-test`)
      .set('Authorization', AUTH)
      .send({value: false});
    expect(res.status).toBe(200);
    expect(target.is_internal_test).toBe(false);
  });

  test('granting admin to the caller themself is allowed', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({id: CALLER_ID});
    routeQueries({target});
    const res = await request(getApp())
      .post(`/api/admin/users/${CALLER_ID}/admin`)
      .set('Authorization', AUTH)
      .send({value: true});
    expect(res.status).toBe(200);
    expect(target.is_admin).toBe(true);
  });

  test('self-demotion is rejected and the flag is unchanged', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({id: CALLER_ID, is_admin: true});
    const {calls} = routeQueries({target});
    const res = await request(getApp())
      .post(`/api/admin/users/${CALLER_ID}/admin`)
      .set('Authorization', AUTH)
      .send({value: false});
    expect(res.status).toBe(400);
    expect(responseBody(res).error).toMatch(/your own admin role/);
    expect(updateCalls(calls)).toEqual([]);
    expect(target.is_admin).toBe(true);
  });

  test('returns 404 for an unknown target user', async () => {
    nockSupabaseGetUser(CALLER_ID);
    routeQueries({target: null});
    const res = await request(getApp())
      .post('/api/admin/users/no-such-user/admin')
      .set('Authorization', AUTH)
      .send({value: true});
    expect(res.status).toBe(404);
  });

  test('rejects a non-boolean value with 400', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({});
    const res = await request(getApp())
      .post(`/api/admin/users/${TARGET_ID}/admin`)
      .set('Authorization', AUTH)
      .send({value: 'yes'});
    expect(res.status).toBe(400);
    expect(updateCalls(calls)).toEqual([]);

    nockSupabaseGetUser(CALLER_ID);
    routeQueries({});
    const res2 = await request(getApp())
      .post(`/api/admin/users/${TARGET_ID}/internal-test`)
      .set('Authorization', AUTH)
      .send({});
    expect(res2.status).toBe(400);

    nockSupabaseGetUser(CALLER_ID);
    routeQueries({});
    const res3 = await request(getApp())
      .post(`/api/admin/users/${TARGET_ID}/admin`)
      .set('Authorization', AUTH);
    expect(res3.status).toBe(400);
  });

  test('rejects a non-admin caller with 403', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({callerIsAdmin: false});
    const res = await request(getApp())
      .post(`/api/admin/users/${TARGET_ID}/admin`)
      .set('Authorization', AUTH)
      .send({value: true});
    expect(res.status).toBe(403);
    expect(updateCalls(calls)).toEqual([]);
  });
});

describe('DELETE /admin/users/:userId (#1052)', () => {
  beforeEach(() => {
    mockDeleteAuthUser.mockReset();
    mockDeleteAuthUser.mockResolvedValue();
    mockServerLog.mockClear();
  });

  test('rejects an unauthenticated caller with 401', async () => {
    const res = await request(getApp()).delete(
      `/api/admin/users/${TARGET_ID}`,
    );
    expect(res.status).toBe(401);
    expect(deleteCalls([])).toEqual([]);
  });

  test('rejects a non-admin caller with 403', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({callerIsAdmin: false});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(403);
    expect(deleteCalls(calls)).toEqual([]);
  });

  test('returns 404 for an unknown target user', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({target: null});
    const res = await request(getApp())
      .delete('/api/admin/users/no-such-user')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
    expect(deleteCalls(calls)).toEqual([]);
    expect(mockDeleteAuthUser).not.toHaveBeenCalled();
  });

  test('self-delete is rejected with 400 and no delete query is issued', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({id: CALLER_ID, is_admin: true});
    const {calls} = routeQueries({target});
    const res = await request(getApp())
      .delete(`/api/admin/users/${CALLER_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(400);
    expect(responseBody(res).error).toMatch(/your own account/);
    expect(deleteCalls(calls)).toEqual([]);
    expect(mockDeleteAuthUser).not.toHaveBeenCalled();
  });

  test('deleting another admin is rejected with 400 and no delete is issued', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({is_admin: true});
    const {calls} = routeQueries({target});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(400);
    expect(responseBody(res).error).toMatch(/another admin/);
    expect(deleteCalls(calls)).toEqual([]);
    expect(mockDeleteAuthUser).not.toHaveBeenCalled();
  });

  test('a QA-flagged account with content deletes in one call', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({is_internal_test: true});
    const inventory = makeInventory({
      recipes: 3,
      meals: 1,
      share_grants_given: 2,
      family_grants_received: 1,
    });
    const {calls} = routeQueries({target, inventory});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res)).toEqual({
      user: {
        id: TARGET_ID,
        email: 'target@example.com',
        displayName: 'Target User',
        isAdmin: false,
        isInternalTest: true,
      },
      ownedData: {
        recipes: 3,
        meals: 1,
        mealPlans: 0,
        shareGrantsGiven: 2,
        shareGrantsReceived: 0,
        familyGrantsGiven: 0,
        familyGrantsReceived: 1,
      },
      flaggedRealContent: false,
    });
    expect(deleteCalls(calls)).toHaveLength(1);
    expect(mockDeleteAuthUser).toHaveBeenCalledWith('target-supabase-uid');
    expect(mockServerLog).toHaveBeenCalledWith(
      'info',
      'admin user deleted',
      expect.objectContaining({
        actorId: CALLER_ID,
        actorEmail: `${CALLER_ID}@test.com`,
        targetId: TARGET_ID,
        targetEmail: 'target@example.com',
        targetIsAdmin: false,
        targetIsInternalTest: true,
        recipes: 3,
        meals: 1,
      }),
    );
  });

  test('an unflagged account with content returns 409 with the inventory and deletes nothing', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const inventory = makeInventory({recipes: 2, meal_plans: 1});
    const {calls} = routeQueries({inventory});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(409);
    expect(responseBody(res).flaggedRealContent).toBe(true);
    expect(responseBody(res).ownedData).toEqual({
      recipes: 2,
      meals: 0,
      mealPlans: 1,
      shareGrantsGiven: 0,
      shareGrantsReceived: 0,
      familyGrantsGiven: 0,
      familyGrantsReceived: 0,
    });
    expect(deleteCalls(calls)).toEqual([]);
    expect(mockDeleteAuthUser).not.toHaveBeenCalled();
    expect(mockServerLog).toHaveBeenCalledWith(
      'warn',
      expect.any(String),
      expect.objectContaining({targetId: TARGET_ID, recipes: 2}),
    );
  });

  test('the same account deletes when confirmRealContent is true', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const inventory = makeInventory({recipes: 2});
    const {calls} = routeQueries({inventory});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH)
      .send({confirmRealContent: true});
    expect(res.status).toBe(200);
    expect(responseBody(res).flaggedRealContent).toBe(true);
    expect(deleteCalls(calls)).toHaveLength(1);
    expect(mockDeleteAuthUser).toHaveBeenCalledWith('target-supabase-uid');
  });

  test('an empty unflagged account deletes', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).flaggedRealContent).toBe(false);
    expect(deleteCalls(calls)).toHaveLength(1);
    expect(mockDeleteAuthUser).toHaveBeenCalledWith('target-supabase-uid');
  });

  test('an auth-delete failure returns 502 after the row delete', async () => {
    nockSupabaseGetUser(CALLER_ID);
    mockDeleteAuthUser.mockRejectedValueOnce(new Error('Auth delete failed'));
    const {calls} = routeQueries({});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(502);
    expect(responseBody(res).error).toBe('Auth delete failed');
    expect(deleteCalls(calls)).toHaveLength(1);
  });
});

describe('DELETE /admin/users/:userId auth-delete failure shapes (#1285 tranche 8)', () => {
  test('a non-Error auth deletion failure answers 502 with the fallback message', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const target = makeUser({is_internal_test: true});
    routeQueries({target});
    mockDeleteAuthUser.mockRejectedValueOnce('auth service exploded');
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(502);
    expect(responseBody(res).error).toBe(
      'Failed to delete authentication account',
    );
  });
});

describe('DELETE /admin/users/:userId missing inventory row (#1285 tranche 8)', () => {
  beforeEach(() => {
    mockDeleteAuthUser.mockReset();
    mockDeleteAuthUser.mockResolvedValue();
    mockServerLog.mockClear();
  });

  test('an absent inventory row deletes with a zeroed owned-data inventory', async () => {
    nockSupabaseGetUser(CALLER_ID);
    const {calls} = routeQueries({inventoryEmpty: true});
    const res = await request(getApp())
      .delete(`/api/admin/users/${TARGET_ID}`)
      .set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(responseBody(res).ownedData).toEqual({
      recipes: 0,
      meals: 0,
      mealPlans: 0,
      shareGrantsGiven: 0,
      shareGrantsReceived: 0,
      familyGrantsGiven: 0,
      familyGrantsReceived: 0,
    });
    expect(deleteCalls(calls)).toHaveLength(1);
  });
});
