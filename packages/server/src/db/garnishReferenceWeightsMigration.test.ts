import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1384: garnish default quantities
// are DB seed data in the #1382 store, never hardcoded gram values
// in garnishDefaults.ts.
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '047_garnish_reference_weights.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 047: garnish reference weights (#1384)', () => {
  test('extends the reference-weight store with the garnish kind', () => {
    expect(sql).toContain('count_item_reference_weights');
    expect(sql).toContain("'count', 'whole', 'part', 'serving', 'garnish'");
  });

  test('seeds the former code-table garnish defaults as data', () => {
    expect(sql).toContain("('zest', 'garnish', 2");
    expect(sql).toContain("('icing', 'garnish', 5");
    expect(sql).toContain("('sprinkles', 'garnish', 2");
    expect(sql).toContain("('citrus slice', 'garnish', 7");
    expect(sql).toContain("('garnish', 'garnish', 2");
  });
});
