import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1383: generic serving weights
// (the protein-powder scoop) are DB seed data in the #1382 store,
// never hardcoded gram values in unitToGrams.ts. The kind check
// must also list 'garnish' so 046 composes with migration 047 in
// either apply order (#1399).
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '046_serving_reference_weights.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 046: serving reference weights (#1383)', () => {
  test('extends the reference-weight store with the serving kind', () => {
    expect(sql).toContain('count_item_reference_weights');
    expect(sql).toContain("'count', 'whole', 'part', 'serving', 'garnish'");
  });

  test('seeds the former code-table scoop values as data', () => {
    expect(sql).toContain("('protein powder scoop', 'serving', 30");
    expect(sql).toContain("('whey protein scoop', 'serving', 30");
  });
});
