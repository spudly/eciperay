import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #900: the provenance record gains a
// nullable author column alongside provenance_source/provenance_detail
// (migration 029); nothing is backfilled, because legacy rows carry no
// author signal to recover.
const migrationSql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '035_recipe_provenance_author.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 035: recipe provenance author', () => {
  test('adds provenance_author to recipes', () => {
    expect(migrationSql).toContain('alter table recipes');
    expect(migrationSql).toContain('add column if not exists provenance_author');
  });

  test('does not backfill, rename, or drop anything', () => {
    expect(migrationSql).not.toContain('update recipes');
    expect(migrationSql).not.toContain('rename');
    expect(migrationSql).not.toContain('drop column');
  });
});
