import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1063 tranche 1: component references
// ride the existing ingredients table (no new table), the kind check
// gains 'recipe', and deleting a component sets the reference null so
// parents degrade to a placeholder instead of breaking.
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '042_component_recipe_references.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 042: component recipe references (#1063)', () => {
  test('adds component_recipe_id referencing recipes with delete-set-null', () => {
    expect(sql).toContain('add column if not exists component_recipe_id uuid');
    expect(sql).toContain('references recipes(id) on delete set null');
  });

  test('extends the ingredient kind check with recipe', () => {
    expect(sql).toContain("kind in ('ingredient', 'heading', 'recipe')");
  });

  test('creates no new table', () => {
    expect(sql).not.toContain('create table');
  });

  test('indexes component lookups', () => {
    expect(sql).toContain('ingredients_component_recipe_id_idx');
  });
});
