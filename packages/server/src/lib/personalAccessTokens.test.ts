import {createHash} from 'node:crypto';

import {makeQueryResult} from '../test/fixtures/queryResult.js';
import {createMockQuery} from '../test/mockQuery.js';

import {resolveUserByPersonalAccessToken} from './personalAccessTokens.js';

const token = 'ecp_test-token-value';
const tokenHash = createHash('sha256').update(token).digest('hex');

const userRow = {
  id: 'user-uuid-1',
  supabase_uid: 'supabase-uid-1',
  email: 'chef@example.com',
};

describe('resolveUserByPersonalAccessToken', () => {
  test('resolves the user and touches last_used_at when the touch is due', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{user_id: 'user-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([userRow]));

    const result = await resolveUserByPersonalAccessToken(token, mockQuery);

    expect(result).toEqual({
      id: 'user-uuid-1',
      supabaseUid: 'supabase-uid-1',
      email: 'chef@example.com',
    });
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery.mock.calls[0]?.[0]).toContain(
      'update personal_access_tokens',
    );
    expect(mockQuery.mock.calls[0]?.[0]).toContain("interval '1 hour'");
    expect(mockQuery.mock.calls[0]?.[1]).toEqual([tokenHash]);
  });

  test('resolves the user via the existence select when the throttled touch updates no row', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      // Touch throttled: last_used_at is still fresh.
      .mockResolvedValueOnce(makeQueryResult([]))
      // Existence select: the token is live, just recently touched.
      .mockResolvedValueOnce(makeQueryResult([{user_id: 'user-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([userRow]));

    const result = await resolveUserByPersonalAccessToken(token, mockQuery);

    expect(result).toEqual({
      id: 'user-uuid-1',
      supabaseUid: 'supabase-uid-1',
      email: 'chef@example.com',
    });
    expect(mockQuery).toHaveBeenCalledTimes(3);
    expect(mockQuery.mock.calls[1]?.[0]).toContain(
      'from personal_access_tokens',
    );
    expect(mockQuery.mock.calls[1]?.[0]).toContain('revoked_at is null');
    expect(mockQuery.mock.calls[1]?.[1]).toEqual([tokenHash]);
  });

  test('returns null for an unknown or revoked token', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const result = await resolveUserByPersonalAccessToken(token, mockQuery);

    expect(result).toBeNull();
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  test('returns null when the owning user row is gone', async () => {
    const mockQuery = createMockQuery();
    mockQuery
      .mockResolvedValueOnce(makeQueryResult([{user_id: 'user-uuid-1'}]))
      .mockResolvedValueOnce(makeQueryResult([]));

    const result = await resolveUserByPersonalAccessToken(token, mockQuery);

    expect(result).toBeNull();
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });
});
