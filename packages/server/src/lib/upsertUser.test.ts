import {makeUser} from '../test/fixtures/user.js';
import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';

import {upsertUserRecord} from './upsertUser.js';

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

describe('upsertUserRecord', () => {
  test('inserts user with supabase uid as primary key', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValue(makeQueryResult([makeUser()]));

    await upsertUserRecord(
      {
        supabaseUid: 'user-uuid-1',
        email: 'test@example.com',
        displayName: 'Test User',
      },
      mockQuery,
    );

    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('insert into users'),
      ['user-uuid-1', 'test@example.com', 'Test User'],
    );
  });

  test('retries once and returns the existing row when a concurrent first-login insert wins the users_pkey race', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockRejectedValueOnce(makeUniqueViolation('users_pkey'))
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(
      {
        supabaseUid: 'user-uuid-1',
        email: 'test@example.com',
        displayName: 'Test User',
      },
      mockQuery,
    );

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('insert into users'),
      ['user-uuid-1', 'test@example.com', 'Test User'],
    );
  });

  test('propagates the error when the users_pkey retry also fails', async () => {
    const mockQuery = createMockQuery();
    const retryError = new Error('database unavailable');
    mockQuery
      .mockRejectedValueOnce(makeUniqueViolation('users_pkey'))
      .mockRejectedValue(retryError);

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(retryError);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  test('rethrows unique violations on constraints other than users_pkey without retrying', async () => {
    const mockQuery = createMockQuery();
    const violation = makeUniqueViolation('users_supabase_uid_key');
    mockQuery.mockRejectedValue(violation);

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(violation);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  test('returns the existing row when the upsert hits pooler exhaustion and the user already exists', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(
      {
        supabaseUid: 'user-uuid-1',
        email: 'test@example.com',
        displayName: 'Test User',
      },
      mockQuery,
    );

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
    expect(mockQuery.mock.calls[1]?.[0]).not.toContain('insert into users');
  });

  test('rethrows the original pooler error when the upsert hits pooler exhaustion and no user row exists', async () => {
    const mockQuery = createMockQuery();
    const poolerError = makePoolerExhaustionError();
    mockQuery
      .mockRejectedValueOnce(poolerError)
      .mockResolvedValue(makeQueryResult([]));

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(poolerError);
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
  });

  test('returns the existing row when the upsert hits a pg-pool connection timeout and the user already exists', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockRejectedValueOnce(makeConnectionTimeoutError())
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(
      {
        supabaseUid: 'user-uuid-1',
        email: 'test@example.com',
        displayName: 'Test User',
      },
      mockQuery,
    );

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('where supabase_uid = $1'),
      ['user-uuid-1'],
    );
    expect(mockQuery.mock.calls[1]?.[0]).not.toContain('insert into users');
  });

  test('rethrows the original timeout error when the upsert hits a pg-pool connection timeout and no user row exists', async () => {
    const mockQuery = createMockQuery();
    const timeoutError = makeConnectionTimeoutError();
    mockQuery
      .mockRejectedValueOnce(timeoutError)
      .mockResolvedValue(makeQueryResult([]));

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(timeoutError);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  test('retries the fallback lookup when it hits pooler exhaustion itself and returns the existing row once a slot frees', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockRejectedValueOnce(makeConnectionTimeoutError())
      .mockResolvedValue(makeQueryResult([makeUser()]));

    const result = await upsertUserRecord(
      {
        supabaseUid: 'user-uuid-1',
        email: 'test@example.com',
        displayName: 'Test User',
      },
      mockQuery,
    );

    expect(result.rows).toEqual([makeUser()]);
    expect(mockQuery).toHaveBeenCalledTimes(4);
    for (const call of mockQuery.mock.calls.slice(1)) {
      expect(call[0]).toContain('where supabase_uid = $1');
      expect(call[0]).not.toContain('insert into users');
      expect(call[1]).toEqual(['user-uuid-1']);
    }
  });

  test('rethrows the original pooler error when every fallback lookup attempt hits pooler exhaustion', async () => {
    const mockQuery = createMockQuery();
    const poolerError = makePoolerExhaustionError();
    mockQuery
      .mockRejectedValueOnce(poolerError)
      .mockRejectedValue(makePoolerExhaustionError());

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(poolerError);
    // 1 upsert + 1 initial fallback select + 3 bounded retries.
    expect(mockQuery).toHaveBeenCalledTimes(5);
  });

  test('rethrows the original pooler error when a retried fallback lookup finds no user row', async () => {
    const mockQuery = createMockQuery();
    const poolerError = makePoolerExhaustionError();
    mockQuery
      .mockRejectedValueOnce(poolerError)
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockResolvedValue(makeQueryResult([]));

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(poolerError);
    expect(mockQuery).toHaveBeenCalledTimes(3);
  });

  test('propagates a non-saturation fallback lookup error immediately without retrying', async () => {
    const mockQuery = createMockQuery();
    const selectFailure = Object.assign(new Error('relation missing'), {
      code: '42P01',
    });
    mockQuery
      .mockRejectedValueOnce(makePoolerExhaustionError())
      .mockRejectedValue(selectFailure);

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(selectFailure);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  test('rethrows non-object errors without a fallback lookup', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockRejectedValue('pooler string failure');

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe('pooler string failure');
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  test('does not issue a fallback lookup for non-pooler errors', async () => {
    const mockQuery = createMockQuery();
    const failure = Object.assign(new Error('some other database error'), {
      code: 'XX000',
    });
    mockQuery.mockRejectedValue(failure);

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(failure);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  test('rethrows non-unique-violation errors without retrying', async () => {
    const mockQuery = createMockQuery();
    const failure = new Error('database unavailable');
    mockQuery.mockRejectedValue(failure);

    await expect(
      upsertUserRecord(
        {
          supabaseUid: 'user-uuid-1',
          email: 'test@example.com',
          displayName: 'Test User',
        },
        mockQuery,
      ),
    ).rejects.toBe(failure);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });
});
