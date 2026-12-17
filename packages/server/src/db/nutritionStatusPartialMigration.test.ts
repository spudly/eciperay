import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1276: both nutrition_status checks
// gain 'partial' so a refresh with skipped ingredients can store a
// partial total instead of presenting it as complete ('ready').
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '043_nutrition_status_partial.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 043: nutrition status partial (#1276)', () => {
  test('widens the recipe_versions nutrition_status check', () => {
    expect(sql).toContain('recipe_versions_nutrition_status_check');
    expect(sql).toContain(
      "nutrition_status in ('pending', 'ready', 'partial', 'failed')",
    );
  });

  test('widens the meal_ingredients nutrition_status check', () => {
    expect(sql).toContain('meal_ingredients_nutrition_status_check');
  });
});
