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

// When the Supabase session-mode pooler is saturated, a query fails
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
  attempt = 0,
): ReturnType<QueryFn> => {
  try {
    return await queryFn(SELECT_USER_BY_SUPABASE_UID_SQL, [supabaseUid]);
  } catch (selectError) {
    if (!isPoolSaturationError(selectError)) {
      throw selectError;
    }
    // Once the retry delays are exhausted, the original upsert
    // error propagates instead of another select attempt.
    const delayMs = FALLBACK_SELECT_RETRY_DELAYS_MS[attempt];
    if (delayMs === undefined) {
      throw originalError;
    }
    await wait(delayMs);
    return selectExistingUserWithRetry(
      queryFn,
      supabaseUid,
      originalError,
      attempt + 1,
    );
  }
};

type ExistingUserRow = {
  email?: string | null;
  display_name?: string | null;
};

// Read-first resolution (issues #736 / #982, 2026-12-10 recurrence):
// the earlier fixes only fell back to a select AFTER the upsert had
// already failed against the saturated pooler, so every authenticated
// request still led with a write — an INSERT ... ON CONFLICT DO UPDATE
// that rewrites the row even when email and display name are unchanged,
// taking a row lock and holding its pooler connection for a write
// transaction. A burst (the 2026-12-10 admin data-quality
// link-ingredients run: 21 requireAuth failures in ~2 minutes) kept the
// 15-client session pool saturated longer than the fallback's ~1.3 s
// retry window, and each failing request's retries competed for the
// same slots. Resolving the common case — a returning user whose stored
// email/display name already match — with a single read removes that
// write pressure from the auth path entirely: no row lock, no WAL, and
// the shortest possible connection hold. The upsert still runs whenever
// the row is missing (first login) or a field actually changed, and the
// saturation fallback below still guards that write.
const isUnchangedUserRow = (
  row: ExistingUserRow,
  {email, displayName}: Omit<UpsertUserOptions, 'supabaseUid'>,
): boolean =>
  row.email === email &&
  // The upsert's DO UPDATE keeps the stored display name when the
  // incoming one is null (coalesce), so a null display name never
  // makes the stored row stale.
  (displayName === null || row.display_name === displayName);

export const upsertUserRecord = async (
  {supabaseUid, email, displayName}: UpsertUserOptions,
  queryFn: QueryFn = defaultQuery,
) => {
  // The read-first select is this function's first pool touch, so it
  // needs the same saturation guard as the fallback below (issue #736
  // recurrence, 2026-12-23): the read-first change left this select
  // unguarded, and the recurrence's stack — requireAuth →
  // upsertUserRecord at THIS select — shows a saturated pooler
  // rejecting it with EMAXCONNSESSION and failing the request even
  // though the user row exists and a brief retry would resolve it.
  // selectExistingUserWithRetry re-runs this same select with bounded
  // backoff on saturation errors, propagates non-saturation errors
  // immediately, and rethrows the original error once the retries are
  // exhausted — exactly the semantics this lookup needs.
  let existing: Awaited<ReturnType<QueryFn>>;
  try {
    existing = await queryFn(SELECT_USER_BY_SUPABASE_UID_SQL, [supabaseUid]);
  } catch (error) {
    if (!isPoolSaturationError(error)) {
      throw error;
    }
    existing = await selectExistingUserWithRetry(queryFn, supabaseUid, error);
  }
  const existingRow = existing.rows[0] as ExistingUserRow | undefined;
  if (existingRow && isUnchangedUserRow(existingRow, {email, displayName})) {
    return existing;
  }
  try {
    return await queryFn(UPSERT_USER_SQL, [supabaseUid, email, displayName]);
  } catch (error) {
    if (isPoolSaturationError(error)) {
      const resolved = await selectExistingUserWithRetry(
        queryFn,
        supabaseUid,
        error,
      );
      if (resolved.rows.length > 0) {
        return resolved;
      }
      throw error;
    }
    if (!isUsersPkeyViolation(error)) {
      throw error;
    }
    return queryFn(UPSERT_USER_SQL, [supabaseUid, email, displayName]);
  }
};
