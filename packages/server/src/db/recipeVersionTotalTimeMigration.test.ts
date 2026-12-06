import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #899: recipe_versions gains a
// nullable total_time_min column, so existing rows read as "no stored
// total" and no backfill is needed.
const migrationSql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '034_recipe_version_total_time.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 034: recipe version total time', () => {
  test('adds a total_time_min column to recipe_versions', () => {
    expect(migrationSql).toContain('alter table recipe_versions');
    expect(migrationSql).toContain('add column if not exists total_time_min');
  });

  test('total_time_min is a nullable integer', () => {
    expect(migrationSql).toContain('integer');
    expect(migrationSql).not.toContain('total_time_min integer not null');
  });

  test('does not rename or drop existing columns', () => {
    expect(migrationSql).not.toContain('rename');
    expect(migrationSql).not.toContain('drop column');
  });
});
