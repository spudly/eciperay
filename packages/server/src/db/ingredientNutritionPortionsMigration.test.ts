import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1279: portion data is stored on
// the ingredient_nutrition cache row (and on pending candidates so a
// confirmed match keeps its portions), with a flag recording when
// the portions came from the AI fallback instead of the source entry.
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '044_ingredient_nutrition_portions.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 044: ingredient nutrition portions (#1279)', () => {
  test('adds portions and the AI-portion flag to ingredient_nutrition', () => {
    expect(sql).toContain('alter table ingredient_nutrition');
    expect(sql).toContain("portions jsonb not null default '[]'::jsonb");
    expect(sql).toContain(
      'portions_ai_estimate boolean not null default false',
    );
  });

  test('adds portions to ingredient_nutrition_candidates', () => {
    expect(sql).toContain('alter table ingredient_nutrition_candidates');
  });
});
