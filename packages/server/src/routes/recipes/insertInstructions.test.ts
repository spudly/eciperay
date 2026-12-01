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
  const queryFn = async (sql: string, params: unknown[] = []) => {
    calls.push({sql, params});
    if (sql.startsWith('select id from ingredients')) {
      const wanted = params[1] as string[];
      const rows = ingredientIds
        .filter(id => wanted.includes(id))
        .map(id => ({id}));
      return {rows, rowCount: rows.length};
    }
    return {rows: [], rowCount: 0};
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
  const queryFn = async (sql: string, params: unknown[] = []) => {
    calls.push({sql, params});
    if (sql.startsWith('select id from ingredients')) {
      const wanted = params[1] as string[];
      return ingredientIds.filter(id => wanted.includes(id)).map(id => ({id}));
    }
    return [];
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

describe('cloneVersionChildren ingredient references (#643)', () => {
  test('carries ingredient IDs and instruction references into the clone', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await cloneVersionChildren('source-1', 'target-1', queryFn);
    const ingredientInsert = calls.find(c =>
      c.sql.startsWith('insert into ingredients'),
    );
    expect(ingredientInsert?.sql).toContain('(id, recipe_version_id');
    expect(ingredientInsert?.sql).toContain('select id, $2');
    const instructionInsert = calls.find(c =>
      c.sql.startsWith('insert into instructions'),
    );
    expect(instructionInsert?.sql).toContain('ingredient_references');
  });
});
