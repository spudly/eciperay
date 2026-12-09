import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #969: the internal/test flag lives
// on the user record (like #621's is_admin), never as a hardcoded email
// in visibility logic, and the migration sweeps already-published
// recipes of flagged accounts back to private with link access revoked.
const migrationSql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '037_users_is_internal_test.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 037: users.is_internal_test', () => {
  test('adds the flag defaulting to false', () => {
    expect(migrationSql).toContain(
      'add column if not exists is_internal_test boolean not null default false',
    );
  });

  test('sweeps flagged owners published recipes to private', () => {
    expect(migrationSql).toContain("set visibility = 'private'");
    expect(migrationSql).toContain('share_token_hash = null');
    expect(migrationSql).toContain("visibility <> 'private'");
    expect(migrationSql).toContain(
      'user_id in (select id from users where is_internal_test)',
    );
  });

  test('revokes issued share tokens and grants for flagged owners', () => {
    expect(migrationSql).toContain('delete from recipe_share_tokens');
    expect(migrationSql).toContain('delete from recipe_share_grants');
  });
});
