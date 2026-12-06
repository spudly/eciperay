import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const migrationSql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '034_recipe_version_yield_text.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 034: recipe version yield text', () => {
  test('adds a yield_text column to recipe_versions', () => {
    expect(migrationSql).toContain('alter table recipe_versions');
    expect(migrationSql).toContain('add column if not exists yield_text');
  });

  test('yield_text is a nullable text column with no default', () => {
    expect(migrationSql).toContain('yield_text text');
    expect(migrationSql).not.toContain('not null');
    expect(migrationSql).not.toContain('default');
  });

  test('does not rename or drop existing columns', () => {
    expect(migrationSql).not.toContain('rename');
    expect(migrationSql).not.toContain('drop column');
  });
});
