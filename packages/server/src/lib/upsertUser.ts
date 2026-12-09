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
// only needs it resolved, not rewritten, so a single lightweight select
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

export const upsertUserRecord = async (
  {supabaseUid, email, displayName}: UpsertUserOptions,
  queryFn: QueryFn = defaultQuery,
) => {
  try {
    return await queryFn(UPSERT_USER_SQL, [supabaseUid, email, displayName]);
  } catch (error) {
    if (isPoolSaturationError(error)) {
      const existing = await queryFn(SELECT_USER_BY_SUPABASE_UID_SQL, [
        supabaseUid,
      ]);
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
