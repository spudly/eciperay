import {insertInstructions} from './queries.js';
import {cloneVersionChildren} from './versionQueries.js';

type RecordedCall = {sql: string; params: unknown[]};

// Minimal QueryFn stand-in: records calls and answers the ingredient
// existence check from a fixed set of IDs belonging to the version.
// Returns pg-shaped QueryResult objects ({rows, ...}), matching the real
// query function in db/query.ts — a plain-array return here is what let
// the #729 "rows.map is not a function" bug pass undetected.
const makeQueryFn = (ingredientIds: string[]) => {
  const calls: RecordedCall[] = [];
  const queryFn = (sql: string, params: unknown[] = []) => {
    calls.push({sql, params});
    if (sql.startsWith('select id from ingredients')) {
      const wanted = params[1] as string[];
      const rows = ingredientIds
        .filter(id => wanted.includes(id))
        .map(id => ({id}));
      return Promise.resolve({rows, rowCount: rows.length});
    }
    return Promise.resolve({rows: [], rowCount: 0});
  };
  return {calls, queryFn: queryFn as never};
};

describe('insertInstructions ingredient references (#643)', () => {
  test('valid references with a pg-shaped QueryFn insert successfully and persist (#729 regression)', async () => {
    const {calls, queryFn} = makeQueryFn(['ing-1', 'ing-2']);
    await insertInstructions(
      'version-1',
      [
        {
          stepNumber: 1,
          body: 'Mix the flour and sugar.',
          ingredientReferences: ['ing-1', 'ing-2'],
        },
      ],
      queryFn,
    );
    const insert = calls.find(c => c.sql.startsWith('insert into instructions'));
    expect(insert?.params).toEqual([
      'version-1',
      1,
      'Mix the flour and sugar.',
      '["ing-1","ing-2"]',
    ]);
  });

  test('defaults to an empty reference list when omitted', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await insertInstructions(
      'version-1',
      [{stepNumber: 1, body: 'Preheat the oven.'}],
      queryFn,
    );
    const insert = calls.find(c => c.sql.startsWith('insert into instructions'));
    expect(insert?.params[3]).toBe('[]');
  });

  test('rejects a reference to an ingredient outside the version, naming the dangling ID and inserting nothing', async () => {
    const {calls, queryFn} = makeQueryFn(['ing-1']);
    await expect(
      insertInstructions(
        'version-1',
        [
          {
            stepNumber: 1,
            body: 'Add the saffron.',
            ingredientReferences: ['ing-999'],
          },
        ],
        queryFn,
      ),
    ).rejects.toThrow('unknown ingredient ids: ing-999');
    expect(
      calls.some(c => c.sql.startsWith('insert into instructions')),
    ).toBe(false);
  });
});

// #738 regression: a query function resolving with a bare rows array
// (a non-QueryResult shape) instead of {rows} must not crash the save
// with "rows.map is not a function".
const makeBareArrayQueryFn = (ingredientIds: string[]) => {
  const calls: RecordedCall[] = [];
  const queryFn = (sql: string, params: unknown[] = []) => {
    calls.push({sql, params});
    if (sql.startsWith('select id from ingredients')) {
      const wanted = params[1] as string[];
      return Promise.resolve(ingredientIds.filter(id => wanted.includes(id)).map(id => ({id})));
    }
    return Promise.resolve([]);
  };
  return {calls, queryFn: queryFn as never};
};

describe('insertInstructions with a bare-array query function (#738)', () => {
  test('valid references insert successfully when the lookup returns a bare rows array', async () => {
    const {calls, queryFn} = makeBareArrayQueryFn(['ing-1', 'ing-2']);
    await insertInstructions(
      'version-1',
      [
        {
          stepNumber: 1,
          body: 'Mix the flour and sugar.',
          ingredientReferences: ['ing-1', 'ing-2'],
        },
      ],
      queryFn,
    );
    const insert = calls.find(c => c.sql.startsWith('insert into instructions'));
    expect(insert?.params).toEqual([
      'version-1',
      1,
      'Mix the flour and sugar.',
      '["ing-1","ing-2"]',
    ]);
  });

  test('a lookup result whose rows are not an array still throws the contract error', async () => {
    const queryFn = (sql: string) => {
      if (sql.startsWith('select id from ingredients')) {
        return Promise.resolve({rows: undefined, rowCount: null});
      }
      return Promise.resolve({rows: [], rowCount: 0});
    };
    await expect(
      insertInstructions(
        'version-1',
        [
          {
            stepNumber: 1,
            body: 'Add the saffron.',
            ingredientReferences: ['ing-999'],
          },
        ],
        queryFn as never,
      ),
    ).rejects.toThrow('unknown ingredient ids: ing-999');
  });

  test('a dangling reference throws the explicit contract error, never a TypeError', async () => {
    const {calls, queryFn} = makeBareArrayQueryFn(['ing-1']);
    await expect(
      insertInstructions(
        'version-1',
        [
          {
            stepNumber: 1,
            body: 'Add the saffron.',
            ingredientReferences: ['ing-999'],
          },
        ],
        queryFn,
      ),
    ).rejects.toThrow('unknown ingredient ids: ing-999');
    expect(
      calls.some(c => c.sql.startsWith('insert into instructions')),
    ).toBe(false);
  });
});

describe('cloneVersionChildren ingredient references (#643, #737)', () => {
  test('clones ingredients under fresh IDs instead of copying source IDs verbatim', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await cloneVersionChildren('source-1', 'target-1', queryFn);
    const cloneInsert = calls.find(c => c.sql.includes('insert into ingredients'));
    expect(cloneInsert).toBeDefined();
    // Fresh IDs are generated per cloned ingredient (#737: copying the
    // source id verbatim violates ingredients_pkey).
    expect(cloneInsert?.sql).toContain('gen_random_uuid()');
    expect(cloneInsert?.sql).not.toContain('select id, $2');
    expect(cloneInsert?.params).toEqual(['source-1', 'target-1']);
  });

  test('remaps instruction ingredient_references through the old -> new ID mapping', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await cloneVersionChildren('source-1', 'target-1', queryFn);
    const cloneInsert = calls.find(c => c.sql.includes('insert into instructions'));
    expect(cloneInsert).toBeDefined();
    // The mapping CTE pairs each source ingredient id with its fresh id,
    // and the instruction insert rewrites references through that mapping
    // (preserving reference order) so they resolve to the cloned
    // version's own ingredient IDs.
    expect(cloneInsert?.sql).toContain('old_id');
    expect(cloneInsert?.sql).toContain('new_id');
    expect(cloneInsert?.sql).toContain('jsonb_array_elements_text');
    expect(cloneInsert?.sql).toContain('ingredient_references');
    // Ingredients and instructions clone in ONE statement, so the
    // mapping cannot leak or be lost between queries.
    expect(
      calls.filter(c => c.sql.includes('insert into ingredients')),
    ).toHaveLength(1);
    expect(cloneInsert?.sql).toContain('insert into ingredients');
  });

  test('still clones tags for the target version', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await cloneVersionChildren('source-1', 'target-1', queryFn);
    const tagInsert = calls.find(c => c.sql.startsWith('insert into recipe_tags'));
    expect(tagInsert?.params).toEqual(['source-1', 'target-1']);
  });
});
