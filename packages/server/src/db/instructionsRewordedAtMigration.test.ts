import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1081's final tranche: the
// persisted reworded-state timestamp on the recipe record. Nullable
// (null = never reworded, or hand-edited since), no backfill.
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '040_recipe_instructions_reworded_at.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 040: recipe instructions_reworded_at (#1081)', () => {
  test('adds a nullable timestamptz column to recipes', () => {
    expect(sql).toContain('alter table recipes');
    expect(sql).toContain(
      'add column if not exists instructions_reworded_at timestamptz',
    );
    expect(sql).not.toMatch(/instructions_reworded_at\s+timestamptz\s+not null/);
  });

  test('backfills nothing', () => {
    expect(sql).not.toContain('update recipes');
  });
});
