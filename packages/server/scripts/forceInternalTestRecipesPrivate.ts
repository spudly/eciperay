import {fileURLToPath} from 'node:url';

import pool from '../src/db/pool.js';
import {query} from '../src/db/query.js';

type QueryFn = typeof query;

type PublishedRecipeRow = {
  id: string;
  title: string;
  visibility: string;
  owner_email: string;
};

const FIND_PUBLISHED_SQL = `
  select r.id, rv.title, r.visibility, u.email as owner_email
  from recipes r
  join users u on u.id = r.user_id
  join recipe_versions rv on rv.id = r.active_version_id
  where u.is_internal_test
    and r.visibility <> 'private'
  order by u.email asc, rv.title asc
`;

const FORCE_PRIVATE_SQL = `
  update recipes
  set visibility = 'private', share_token_hash = null
  where id = $1
`;

/**
 * One-time sweep for #969: every recipe owned by an internal/test
 * account (users.is_internal_test — e.g. the shared QA account) that is
 * currently public or unlisted is forced back to private, with its
 * link access revoked exactly like a visibility reset to private
 * (issued share tokens and recipient grants deleted). Migration 037
 * performs the same sweep for accounts flagged before it runs; this
 * script covers accounts flagged afterwards (the QA account is flagged
 * by a manual update, per the migration's instructions).
 *
 * Prints one line per recipe (owner, title, previous visibility) and a
 * final count, so the output can be reported on #969 verbatim.
 *
 * Run manually, once, AFTER the owning account has been flagged:
 *   pnpm --filter @eciperay/server exec tsx scripts/forceInternalTestRecipesPrivate.ts
 */
export const forceInternalTestRecipesPrivate = async (
  queryFn: QueryFn = query,
): Promise<PublishedRecipeRow[]> => {
  const found = await queryFn<PublishedRecipeRow>(FIND_PUBLISHED_SQL);
  for (const row of found.rows) {
    await queryFn(FORCE_PRIVATE_SQL, [row.id]);
    await queryFn(`delete from recipe_share_tokens where recipe_id = $1`, [
      row.id,
    ]);
    await queryFn(`delete from recipe_share_grants where recipe_id = $1`, [
      row.id,
    ]);
    console.log(
      `${row.owner_email}: "${row.title}" (${row.id}) was ${row.visibility} -> private`,
    );
  }
  console.log(
    `Forced ${found.rows.length} internal/test-account recipe(s) to private.`,
  );
  return found.rows;
};

const isMain =
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === process.argv[1];

if (isMain) {
  void (async () => {
    try {
      await forceInternalTestRecipesPrivate();
    } finally {
      await pool.end();
    }
  })().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
