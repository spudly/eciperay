import {makeUser} from '../test/fixtures/user.js';
import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';

import {upsertUserRecord} from './upsertUser.js';

// Rows as the database returns them (snake_case columns), matching
// SELECT_USER_BY_SUPABASE_UID_SQL / the upsert's RETURNING list.
const makeStoredUserRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-uuid-1',
  supabase_uid: 'user-uuid-1',
  email: 'test@example.com',
  display_name: 'Test User',
  is_admin: false,
  is_internal_test: false,
  created_at: '2024-01-01T00:00:00.000Z',
  ...overrides,
});

const makeUniqueViolation = (constraint: string) =>
  Object.assign(
    new Error(`duplicate key value violates unique constraint "${constraint}"`),
    {code: '23505', constraint},
  );

const makePoolerExhaustionError = () =>
  Object.assign(
    new Error(
      '(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15',
    ),
    {code: 'EMAXCONNSESSION'},
  );

// pg-pool raises this (with no error code) when acquiring a connection
// exceeds connectionTimeoutMillis — the local-pool phase of the same
// pooler saturation (issue #982).
const makeConnectionTimeoutError = () =>
  new Error('Connection terminated due to connection timeout');

const input = {
  supabaseUid: 'user-uuid-1',
  email: 'test@example.com',
  displayName: 'Test User',
};

describe('upsertUserRecord', () => {
  test('returns the existing row without writing when nothing changed', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([makeStoredUserRow()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeStoredUserRow()]);
    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
    expect(mockQuery.mock.calls[0]?.[0]).not.toContain('insert into users');
  });

  test('treats a null display name as unchanged (the upsert coalesce keeps the stored name)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(
      makeQueryResult([makeStoredUserRow({display_name: 'Kept Name'})]),
    );

    const result = await upsertUserRecord(
      {...input, displayName: null},
      mockQuery,
    );

    expect(result.rows).toEqual([
      makeStoredUserRow({display_name: 'Kept Name'}),
    ]);
    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(mockQuery.mock.calls[0]?.[0]).not.toContain('insert into users');
  });

  test('upserts when the stored email differs from the authenticated email', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([makeStoredUserRow({email: 'old@example.com'})]),
      )
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('insert into users'),
      ['user-uuid-1', 'test@example.com', 'Test User'],
    );
  });

  test('upserts when the stored display name differs', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(
        makeQueryResult([makeStoredUserRow({display_name: 'Old Name'})]),
      )
      .mockResolvedValue(makeQueryResult([makeUser()]));

    await upsertUserRecord(input, mockQuery);

    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('insert into users'),
      ['user-uuid-1', 'test@example.com', 'Test User'],
    );
  });

  test('inserts user with supabase uid as primary key when no row exists', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValue(makeQueryResult([makeUser()]));

    await upsertUserRecord(input, mockQuery);

    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('insert into users'),
      ['user-uuid-1', 'test@example.com', 'Test User'],
    );
  });

  test('propagates a saturation error from the initial lookup after the bounded retries, without attempting the upsert', async () => {
    const mockQuery = createMockQuery();
    const poolerError = makePoolerExhaustionError();
    mockQuery.mockRejectedValue(poolerError);

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(poolerError);
    // 1 initial select + the retry helper's 4 attempts (initial try +
    // 3 bounded backoff retries), all selects.
    expect(mockQuery).toHaveBeenCalledTimes(5);
    for (const call of mockQuery.mock.calls) {
      expect(call[0]).not.toContain('insert into users');
    }
  });

  test('returns the existing row when the initial lookup hits pooler exhaustion once and a retry finds the row', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockResolvedValue(makeQueryResult([makeStoredUserRow()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeStoredUserRow()]);
    expect(mockQuery).toHaveBeenCalledTimes(2);
    for (const call of mockQuery.mock.calls) {
      expect(call[0]).toContain('where supabase_uid = $1');
      expect(call[0]).not.toContain('insert into users');
    }
  });

  test('proceeds to the upsert when a retried initial lookup finds no row (genuine first login during a burst)', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockRejectedValueOnce(makeConnectionTimeoutError())
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockQuery).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('insert into users'),
      ['user-uuid-1', 'test@example.com', 'Test User'],
    );
  });

  test('retries once and returns the existing row when a concurrent first-login insert wins the users_pkey race', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(makeUniqueViolation('users_pkey'))
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockQuery).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('insert into users'),
      ['user-uuid-1', 'test@example.com', 'Test User'],
    );
  });

  test('propagates the error when the users_pkey retry also fails', async () => {
    const mockQuery = createMockQuery();
    const retryError = new Error('database unavailable');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(makeUniqueViolation('users_pkey'))
      .mockRejectedValue(retryError);

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(retryError);
    expect(mockQuery).toHaveBeenCalledTimes(3);
  });

  test('rethrows unique violations on constraints other than users_pkey without retrying', async () => {
    const mockQuery = createMockQuery();
    const violation = makeUniqueViolation('users_supabase_uid_key');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValue(violation);

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(violation);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  test('returns the existing row when the upsert hits pooler exhaustion and the user already exists', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockQuery).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
    expect(mockQuery.mock.calls[2]?.[0]).not.toContain('insert into users');
  });

  test('rethrows the original pooler error when the upsert hits pooler exhaustion and no user row exists', async () => {
    const mockQuery = createMockQuery();
    const poolerError = makePoolerExhaustionError();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(poolerError)
      .mockResolvedValue(makeQueryResult([]));

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(poolerError);
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockQuery).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
  });

  test('returns the existing row when the upsert hits a pg-pool connection timeout and the user already exists', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(makeConnectionTimeoutError())
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockQuery).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
    expect(mockQuery.mock.calls[2]?.[0]).not.toContain('insert into users');
  });

  test('rethrows the original timeout error when the upsert hits a pg-pool connection timeout and no user row exists', async () => {
    const mockQuery = createMockQuery();
    const timeoutError = makeConnectionTimeoutError();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(timeoutError)
      .mockResolvedValue(makeQueryResult([]));

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(timeoutError);
    expect(mockQuery).toHaveBeenCalledTimes(3);
  });

  test('retries the fallback lookup when it hits pooler exhaustion itself and returns the existing row once a slot frees', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockRejectedValueOnce(makeConnectionTimeoutError())
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(input, mockQuery);

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(5);
    for (const call of mockQuery.mock.calls.slice(2)) {
      expect(call[0]).toContain('where supabase_uid = $1');
      expect(call[0]).not.toContain('insert into users');
      expect(call[1]).toEqual(['user-uuid-1']);
    }
  });

  test('rethrows the original pooler error when every fallback lookup attempt hits pooler exhaustion', async () => {
    const mockQuery = createMockQuery();
    const poolerError = makePoolerExhaustionError();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(poolerError)
      .mockRejectedValue(makePoolerExhaustionError());

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(poolerError);
    // 1 initial select + 1 upsert + 1 initial fallback select + 3 bounded retries.
    expect(mockQuery).toHaveBeenCalledTimes(6);
  });

  test('rethrows the original pooler error when a retried fallback lookup finds no user row', async () => {
    const mockQuery = createMockQuery();
    const poolerError = makePoolerExhaustionError();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(poolerError)
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockResolvedValue(makeQueryResult([]));

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(poolerError);
    expect(mockQuery).toHaveBeenCalledTimes(4);
  });

  test('propagates a non-saturation fallback lookup error immediately without retrying', async () => {
    const mockQuery = createMockQuery();
    const selectFailure = Object.assign(new Error('relation missing'), {
      code: '42P01',
    });
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockRejectedValue(selectFailure);

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(
      selectFailure,
    );
    expect(mockQuery).toHaveBeenCalledTimes(3);
  });

  test('rethrows non-object errors from the initial lookup without attempting the upsert', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue('pooler string failure');

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(
      'pooler string failure',
    );
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  test('does not issue a fallback lookup for non-pooler upsert errors', async () => {
    const mockQuery = createMockQuery();
    const failure = Object.assign(new Error('some other database error'), {
      code: 'XX000',
    });
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValue(failure);

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(failure);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  test('rethrows non-unique-violation upsert errors without retrying', async () => {
    const mockQuery = createMockQuery();
    const failure = new Error('database unavailable');
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockRejectedValue(failure);

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(failure);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });
});

describe('upsertUserRecord non-object upsert failures (#1285 tranche 5)', () => {
  test('propagates a non-object error thrown by the upsert without a fallback lookup', async () => {
    const mockQuery = createMockQuery();
    // Initial lookup: no existing row, so the upsert runs.
    mockQuery.mockResolvedValueOnce(makeQueryResult([]));
    // Upsert throws a bare string (a non-pg failure shape): it is neither
    // pool saturation nor a users_pkey violation, so it must propagate.
    mockQuery.mockRejectedValueOnce('upsert exploded');

    await expect(upsertUserRecord(input, mockQuery)).rejects.toBe(
      'upsert exploded',
    );
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });
});
