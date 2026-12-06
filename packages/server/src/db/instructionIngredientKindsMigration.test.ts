import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const migrationSql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '036_instruction_ingredient_kinds.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 036: instruction/ingredient kinds and step titles (#896)', () => {
  test('adds kind and title to instructions with a step default', () => {
    expect(migrationSql).toContain('alter table instructions');
    expect(migrationSql).toContain(
      "add column if not exists kind text not null default 'step'",
    );
    expect(migrationSql).toContain('add column if not exists title text');
    expect(migrationSql).toContain("kind in ('step', 'heading')");
  });

  test('adds kind to ingredients with an ingredient default', () => {
    expect(migrationSql).toContain('alter table ingredients');
    expect(migrationSql).toContain(
      "add column if not exists kind text not null default 'ingredient'",
    );
    expect(migrationSql).toContain("kind in ('ingredient', 'heading')");
  });

  test('performs no backfill and drops or renames nothing', () => {
    expect(migrationSql).not.toContain('update instructions set');
    expect(migrationSql).not.toContain('update ingredients set');
    expect(migrationSql).not.toContain('rename');
    expect(migrationSql).not.toContain('drop column');
  });
});
