import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #983: migration 029's
// `recipes_provenance_source_check` predates the explicit `unknown`
// provenance source #831 added to the RecipeProvenanceSource type and
// the RecipeProvenanceSchema zod enum, so writing an `unknown`
// provenance (the admin Data Quality set-provenance action) violated
// the check constraint in production. Migration 038 replaces the
// constraint with the full canonical source set — every value the type
// and schema allow, including `unknown` — under the same name.
const readMigration = (filename: string) =>
  readFileSync(
    join(fileURLToPath(import.meta.url), '..', 'migrations', filename),
    'utf8',
  ).toLowerCase();

const migrationSql = readMigration(
  '038_recipe_provenance_unknown_source.sql',
);
const originalSql = readMigration('029_recipe_provenance.sql');

const allowedSources = (sql: string): string[] => {
  const match = sql.match(/provenance_source in \(([^)]*)\)/);
  if (!match?.[1]) {
    throw new Error('no provenance_source check found');
  }
  return [...match[1].matchAll(/'([^']+)'/g)].flatMap(m =>
    m[1] ? [m[1]] : [],
  );
};

describe('migration 038: recipe provenance unknown source (#983)', () => {
  test('replaces the provenance_source check under its original name', () => {
    expect(migrationSql).toContain('alter table recipes');
    expect(migrationSql).toContain(
      'drop constraint if exists recipes_provenance_source_check',
    );
    expect(migrationSql).toContain(
      'add constraint recipes_provenance_source_check',
    );
  });

  test('allows unknown alongside every source migration 029 allowed', () => {
    const allowed = allowedSources(migrationSql);
    expect(allowed).toContain('unknown');
    for (const source of allowedSources(originalSql)) {
      expect(allowed).toContain(source);
    }
    // The full canonical set the type + zod schema carry — no more,
    // no less, so the database cannot drift from the model again.
    expect([...allowed].sort()).toEqual(
      [
        'original',
        'ai_generated',
        'import_url',
        'import_cookbook_photo',
        'import_text',
        'import_bulk',
        'shared_clone',
        'other',
        'unknown',
      ].sort(),
    );
  });

  test('does not backfill, rename, or drop anything else', () => {
    expect(migrationSql).not.toContain('update recipes');
    expect(migrationSql).not.toContain('rename');
    expect(migrationSql).not.toContain('drop column');
    expect(migrationSql).not.toContain('drop table');
  });
});
