import {query as defaultQuery} from '../db/query.js';

type QueryFn = typeof defaultQuery;

export type UpsertUserOptions = {
  supabaseUid: string;
  email: string;
  displayName: string | null;
};

const UPSERT_USER_SQL = `
  insert into users (id, supabase_uid, email, display_name)
  values ($1, $1, $2, $3)
  on conflict (supabase_uid)
  do update set email        = excluded.email,
                display_name = coalesce(excluded.display_name, users.display_name)
  returning id, supabase_uid, email, display_name, is_admin, is_internal_test, created_at
`;

// The insert sets both `id` and `supabase_uid` from the same value, but
// ON CONFLICT only arbitrates the supabase_uid unique index. When two
// first-login syncs for the same brand-new user run concurrently, the
// losing insert can therefore still fail on the primary key instead
// (users_pkey — issue #157). Postgres only raises that violation once
// the winning transaction has committed, so retrying the upsert once
// resolves through the supabase_uid conflict path and returns the row
// the winning request created.
const isUsersPkeyViolation = (error: unknown): boolean => {
  const pgError = error as {code?: string; constraint?: string};
  return pgError.code === '23505' && pgError.constraint === 'users_pkey';
};

const SELECT_USER_BY_SUPABASE_UID_SQL = `
  select id, supabase_uid, email, display_name, is_admin, is_internal_test, created_at
  from users
  where supabase_uid = $1
`;

// When the Supabase session-mode pooler is saturated, the upsert fails
// in one of two phases. The pooler itself rejects with EMAXCONNSESSION
// (issue #736); before that, the local pg pool gives up waiting for a
// connection and pg-pool raises "Connection terminated due to
// connection timeout" with no error code (issue #982 — same saturation,
// earlier phase, observed ~35 minutes before the EMAXCONNSESSION burst
// on 2026-12-08). Neither failure says anything about whether the user
// exists: for a returning user the row is already there and requireAuth
// only needs it resolved, not rewritten, so a lightweight select
// can serve the request. A genuine first login has no row — the select
// comes back empty and the original error must propagate rather than
// silently skipping creation.
const isPoolSaturationError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const pgError = error as {code?: string; message?: string};
  return (
    pgError.code === 'EMAXCONNSESSION' ||
    (typeof pgError.message === 'string' &&
      (pgError.message.includes('EMAXCONNSESSION') ||
        pgError.message.includes(
          'Connection terminated due to connection timeout',
        )))
  );
};

// The fallback select below goes through the SAME saturated pool as
// the upsert it rescues (issue #736 recurrence, 2026-12-08): a single
// unguarded select therefore throws the very saturation error it was
// meant to absorb — uncaught, out of the catch block — and the request
// fails exactly as if no fallback existed. Saturation during a burst
// is transient (slots free as in-flight requests finish), so retry the
// lightweight select a bounded number of times with brief backoff
// before giving up. If every attempt is saturated, the ORIGINAL upsert
// error propagates (preserving the first-login semantics below); a
// non-saturation error from the select is a real failure and
// propagates immediately, unretried.
const FALLBACK_SELECT_RETRY_DELAYS_MS = [100, 300, 900] as const;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const selectExistingUserWithRetry = async (
  queryFn: QueryFn,
  supabaseUid: string,
  originalError: unknown,
) => {
  for (
    let attempt = 0;
    attempt <= FALLBACK_SELECT_RETRY_DELAYS_MS.length;
    attempt += 1
  ) {
    try {
      return await queryFn(SELECT_USER_BY_SUPABASE_UID_SQL, [supabaseUid]);
    } catch (selectError) {
      if (!isPoolSaturationError(selectError)) {
        throw selectError;
      }
      const delayMs = FALLBACK_SELECT_RETRY_DELAYS_MS[attempt];
      if (delayMs === undefined) {
        throw originalError;
      }
      await wait(delayMs);
    }
  }
  // Unreachable: the loop either returns a result or throws.
  throw originalError;
};

export const upsertUserRecord = async (
  {supabaseUid, email, displayName}: UpsertUserOptions,
  queryFn: QueryFn = defaultQuery,
) => {
  try {
    return await queryFn(UPSERT_USER_SQL, [supabaseUid, email, displayName]);
  } catch (error) {
    if (isPoolSaturationError(error)) {
      const existing = await selectExistingUserWithRetry(
        queryFn,
        supabaseUid,
        error,
      );
      if (existing.rows.length > 0) {
        return existing;
      }
      throw error;
    }
    if (!isUsersPkeyViolation(error)) {
      throw error;
    }
    return queryFn(UPSERT_USER_SQL, [supabaseUid, email, displayName]);
  }
};
