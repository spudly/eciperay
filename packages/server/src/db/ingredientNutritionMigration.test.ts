import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1051 tranche 1: the shared
// per-ingredient nutrition cache the USDA -> Open Food Facts ->
// AI-estimate lookup chain resolves into. Every stored value carries
// provenance (the #609 type + validated-value pattern), fiber/sugar
// stay nullable (OFF sometimes lacks them; null fiber omits net
// carbs per #613), and the migration backfills nothing — legacy rows
// keep their stored values, with the denormalized flags defaulting to
// describe them accurately (all legacy nutrition is AI-estimated,
// none is from OFF).
const readMigration = (filename: string) =>
  readFileSync(
    join(fileURLToPath(import.meta.url), '..', 'migrations', filename),
    'utf8',
  ).toLowerCase();

const sql = readMigration('039_ingredient_nutrition.sql');

const checkValues = (column: string): string[] => {
  const match = sql.match(
    new RegExp(`${column}[^;]*?in \\(([^)]*)\\)`),
  );
  if (!match?.[1]) {
    throw new Error(`no ${column} check found`);
  }
  return [...match[1].matchAll(/'([^']+)'/g)].flatMap(m =>
    m[1] ? [m[1]] : [],
  );
};

describe('migration 039: ingredient nutrition cache (#1051)', () => {
  test('creates the cache table keyed by unique normalized name', () => {
    expect(sql).toContain('create table if not exists ingredient_nutrition');
    expect(sql).toContain('normalized_name text not null unique');
    expect(sql).toContain('display_name    text not null');
  });

  test('stores per-100g values with fiber and sugar nullable', () => {
    for (const column of [
      'calories_kcal',
      'protein_g',
      'carbs_g',
      'fiber_g',
      'fat_g',
      'sodium_mg',
      'sugar_g',
    ]) {
      expect(sql).toContain(`${column}`);
      expect(sql).toContain('double precision');
    }
    // No NOT NULL on the value columns: a source may lack fiber or
    // sugar, and the row must still be storable.
    expect(sql).not.toMatch(/fiber_g\s+double precision not null/);
    expect(sql).not.toMatch(/sugar_g\s+double precision not null/);
  });

  test('provenance accepts exactly the three lookup-chain tiers', () => {
    expect([...checkValues('provenance')].sort()).toEqual(
      ['ai-estimate', 'open_food_facts', 'usda_fdc'].sort(),
    );
    expect(sql).toContain('source_ref');
    expect([...checkValues('source_dataset')].sort()).toEqual(
      ['branded', 'foundation', 'sr_legacy'].sort(),
    );
    expect(sql).toContain('source_brand');
  });

  test('match bookkeeping carries the three match statuses', () => {
    expect([...checkValues('match_status')].sort()).toEqual(
      ['auto', 'confirmed', 'unconfirmed'].sort(),
    );
    expect(sql).toContain('matched_name');
    expect(sql).toContain('last_checked_at timestamptz');
  });

  test('indexes the ai-estimate re-check working set', () => {
    expect(sql).toContain('ingredient_nutrition_ai_estimate_idx');
    expect(sql).toContain("where provenance = 'ai-estimate'");
  });

  test('links ingredients and meal_ingredients to the cache', () => {
    expect(sql).toContain('alter table ingredients');
    expect(sql).toContain('alter table meal_ingredients');
    expect(sql.match(/nutrition_id uuid/g)).toHaveLength(2);
    expect(
      sql.match(/references ingredient_nutrition\(id\)/g),
    ).toHaveLength(2);
  });

  test('aggregate flags default to the legacy truth', () => {
    expect(
      sql.match(/nutrition_has_ai_estimate boolean not null default true/g),
    ).toHaveLength(2);
    expect(
      sql.match(/nutrition_has_off boolean not null default false/g),
    ).toHaveLength(2);
    expect(sql).toContain('alter table recipe_versions');
  });

  test('does not backfill or rewrite existing nutrition values', () => {
    expect(sql).not.toMatch(/update (recipes|recipe_versions|ingredients|meal_ingredients) set/);
    expect(sql).not.toContain('drop table');
    expect(sql).not.toContain('drop column');
  });
});
