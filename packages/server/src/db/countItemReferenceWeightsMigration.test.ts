import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pins the migration contract for #1382 (rescoped): reference
// weights live in the DB, seeded from the former code tables plus
// the #1387 values, so adding one is a data operation.
const sql = readFileSync(
  join(
    fileURLToPath(import.meta.url),
    '..',
    'migrations',
    '045_count_item_reference_weights.sql',
  ),
  'utf8',
).toLowerCase();

describe('migration 045: count item reference weights (#1382)', () => {
  test('creates the reference-weight store', () => {
    expect(sql).toContain('create table if not exists count_item_reference_weights');
    expect(sql).toContain("'count', 'whole', 'part'");
  });

  test('seeds the former code tables and the #1387 values', () => {
    expect(sql).toContain("('egg', 'count', 50");
    expect(sql).toContain("('orange', 'whole', 140, 96, 140, 184)");
    expect(sql).toContain("('blueberry', 'whole', 1.5");
    expect(sql).toContain("('sandwich cookie', 'whole', 11");
    expect(sql).toContain("('golden oreo', 'whole', 11");
    expect(sql).toContain("('lemon slice', 'part', 7");
  });
});
