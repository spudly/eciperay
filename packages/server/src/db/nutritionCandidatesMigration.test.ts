import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1051's DQ matching tranche: the
// below-threshold USDA/OFF candidates the lookup proposes for an
// unconfirmed AI estimate are persisted (migration 041) so the
// data-quality queue can present them for confirmation — they are a
// proposal, never data, until a user confirms one.
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '041_ingredient_nutrition_candidates.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 041: ingredient nutrition candidates (#1051)', () => {
  test('creates the candidates table keyed to the estimate row', () => {
    expect(sql).toContain(
      'create table if not exists ingredient_nutrition_candidates',
    );
    expect(sql).toContain('references ingredient_nutrition(id) on delete cascade');
    expect(sql).toContain('unique (nutrition_id, provenance, source_ref)');
  });

  test('provenance accepts only the two real-source tiers', () => {
    const match = sql.match(/provenance[^;]*?in \(([^)]*)\)/);
    const values = [...(match?.[1] ?? '').matchAll(/'([^']+)'/g)].map(
      m => m[1],
    );
    expect(values).toEqual(['usda_fdc', 'open_food_facts']);
  });

  test('per-100g values mirror the cache table, fiber and sugar nullable', () => {
    for (const column of [
      'calories_kcal',
      'protein_g',
      'carbs_g',
      'fiber_g',
      'fat_g',
      'sodium_mg',
      'sugar_g',
    ]) {
      expect(sql).toContain(column);
    }
    expect(sql).not.toMatch(/fiber_g\s+double precision not null/);
    expect(sql).not.toMatch(/sugar_g\s+double precision not null/);
    expect(sql).toContain('score           double precision not null');
  });
});
