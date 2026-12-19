import {
  insertIngredients,
  insertInstructions,
  remapIngredientIdsForNewVersion,
  remapIngredientIdsForReplace,
} from './queries.js';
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
      'step',
      null,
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
    expect(insert?.params[5]).toBe('[]');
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
      'step',
      null,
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

describe('insertInstructions heading rows and step titles (#896)', () => {
  test('persists a heading row with a null title and no references, and trims a step title', async () => {
    const {calls, queryFn} = makeQueryFn(['ing-1']);
    await insertInstructions(
      'version-1',
      [
        {stepNumber: 1, kind: 'heading', body: 'Make the dough'},
        {
          stepNumber: 2,
          kind: 'step',
          title: '  Mix  ',
          body: 'Mix the flour.',
          ingredientReferences: ['ing-1'],
        },
      ],
      queryFn,
    );
    const inserts = calls.filter(c =>
      c.sql.startsWith('insert into instructions'),
    );
    expect(inserts[0]?.params).toEqual([
      'version-1',
      1,
      'heading',
      null,
      'Make the dough',
      '[]',
    ]);
    expect(inserts[1]?.params).toEqual([
      'version-1',
      2,
      'step',
      'Mix',
      'Mix the flour.',
      '["ing-1"]',
    ]);
  });

  test('an empty step title normalizes to null', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await insertInstructions(
      'version-1',
      [{stepNumber: 1, title: '   ', body: 'Preheat the oven.'}],
      queryFn,
    );
    const insert = calls.find(c => c.sql.startsWith('insert into instructions'));
    expect(insert?.params[3]).toBeNull();
  });

  test('rejects a heading row with empty text and inserts nothing', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await expect(
      insertInstructions(
        'version-1',
        [{stepNumber: 1, kind: 'heading', body: '   '}],
        queryFn,
      ),
    ).rejects.toThrow('instruction heading rows must have non-empty body text');
    expect(
      calls.some(c => c.sql.startsWith('insert into instructions')),
    ).toBe(false);
  });
});

describe('remapIngredientIdsForNewVersion (#1274 regression)', () => {
  const ingredient = {
    sortOrder: 0,
    name: 'Flour',
    quantity: 2,
    unit: 'cups',
    notes: null,
    isOptional: false,
  };
  test('assigns fresh IDs and remaps instruction references through them', () => {
    const {ingredients, instructions} = remapIngredientIdsForNewVersion(
      [{...ingredient, id: 'ingredient-uuid-1'}],
      [
        {
          stepNumber: 1,
          body: 'Mix the flour.',
          ingredientReferences: ['ingredient-uuid-1'],
        },
      ],
    );
    const newId = ingredients[0]?.id;
    expect(newId).toBeTruthy();
    expect(newId).not.toBe('ingredient-uuid-1');
    expect(instructions[0]?.ingredientReferences).toEqual([newId]);
  });

  test('leaves ID-less ingredients and unknown references untouched', () => {
    const {ingredients, instructions} = remapIngredientIdsForNewVersion(
      [{...ingredient}],
      [
        {
          stepNumber: 1,
          body: 'Add the saffron.',
          ingredientReferences: ['ing-999'],
        },
      ],
    );
    expect(ingredients[0]?.id).toBeUndefined();
    // Unknown references stay as-is so insertInstructions still
    // rejects them as dangling instead of silently dropping them.
    expect(instructions[0]?.ingredientReferences).toEqual(['ing-999']);
  });
});

describe('remapIngredientIdsForReplace (#1274 in-place recurrence)', () => {
  const ingredient = {
    sortOrder: 0,
    name: 'Flour',
    quantity: 2,
    unit: 'cups',
    notes: null,
    isOptional: false,
  };
  test('remaps foreign IDs and their references; preserves own IDs', () => {
    const {ingredients, instructions} = remapIngredientIdsForReplace(
      [
        {...ingredient, id: 'foreign-1'},
        {...ingredient, id: 'own-1'},
        {...ingredient},
      ],
      [
        {
          stepNumber: 1,
          body: 'Mix.',
          ingredientReferences: ['foreign-1', 'own-1', 'unknown-1'],
        },
        {stepNumber: 2, body: 'Rest.'},
        {stepNumber: 3, body: 'Serve.', ingredientReferences: []},
      ],
      new Set(['foreign-1']),
    );
    expect(ingredients[0]?.id).not.toBe('foreign-1');
    expect(ingredients[1]?.id).toBe('own-1');
    expect(ingredients[2]?.id).toBeUndefined();
    expect(instructions[0]?.ingredientReferences).toEqual([
      ingredients[0]?.id,
      'own-1',
      'unknown-1',
    ]);
    expect(instructions[1]?.ingredientReferences).toBeUndefined();
    expect(instructions[2]?.ingredientReferences).toEqual([]);
  });

  test('a duplicated foreign ID gets two fresh IDs; references follow the first', () => {
    const {ingredients, instructions} = remapIngredientIdsForReplace(
      [
        {...ingredient, id: 'foreign-1'},
        {...ingredient, id: 'foreign-1'},
      ],
      [
        {
          stepNumber: 1,
          body: 'Mix.',
          ingredientReferences: ['foreign-1'],
        },
      ],
      new Set(['foreign-1']),
    );
    expect(ingredients[0]?.id).not.toBe('foreign-1');
    expect(ingredients[1]?.id).not.toBe('foreign-1');
    expect(ingredients[1]?.id).not.toBe(ingredients[0]?.id);
    expect(instructions[0]?.ingredientReferences).toEqual([
      ingredients[0]?.id,
    ]);
  });
});

describe('insertIngredients heading rows (#896)', () => {
  test('persists the heading kind with the heading text in name', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await insertIngredients(
      'version-1',
      [
        {
          sortOrder: 0,
          kind: 'heading',
          name: 'For the dressing',
          quantity: null,
          unit: null,
          notes: null,
          isOptional: false,
        },
      ],
      queryFn,
    );
    const insert = calls.find(c => c.sql.startsWith('insert into ingredients'));
    expect(insert?.sql).toContain('kind');
    expect(insert?.params).toContain('heading');
    expect(insert?.params).toContain('For the dressing');
  });

  test('rejects an ingredient heading row with empty text', async () => {
    const {queryFn} = makeQueryFn([]);
    await expect(
      (async () =>
        insertIngredients(
          'version-1',
          [
            {
              sortOrder: 0,
              kind: 'heading',
              name: '  ',
              quantity: null,
              unit: null,
              notes: null,
              isOptional: false,
            },
          ],
          queryFn,
        ))(),
    ).rejects.toThrow('ingredient heading rows must have non-empty name text');
  });
});

describe('insertIngredients component rows (#1285 tranche 5)', () => {
  test('persists the component recipe id for a recipe-kind row', async () => {
    const {calls, queryFn} = makeQueryFn([]);
    await insertIngredients(
      'version-1',
      [
        {
          sortOrder: 0,
          kind: 'recipe',
          name: 'Marinara sauce',
          quantity: null,
          unit: null,
          notes: null,
          isOptional: false,
          componentRecipeId: 'recipe-sauce',
        },
      ],
      queryFn,
    );
    const insert = calls.find(c => c.sql.startsWith('insert into ingredients'));
    expect(insert?.params).toContain('recipe-sauce');
  });

  test('rejects a recipe-kind row that names no component recipe', async () => {
    const {queryFn} = makeQueryFn([]);
    expect(() =>
      insertIngredients(
        'version-1',
        [
          {
            sortOrder: 0,
            kind: 'recipe',
            name: 'Marinara sauce',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
        ],
        queryFn,
      ),
    ).toThrow('recipe ingredient rows must name a component recipe');
  });
});

describe('remapIngredientIdsForNewVersion unknown references (#1285 tranche 9)', () => {
  it('leaves references to ids outside the ingredient list unchanged', () => {
    const {instructions: remapped} = remapIngredientIdsForNewVersion(
      [{id: 'ing-1', name: 'flour', sortOrder: 0} as never],
      [
        {
          id: 'step-1',
          body: 'Mix.',
          ingredientReferences: ['ing-1', 'ing-external'],
        } as never,
      ],
    );
    expect(remapped[0]?.ingredientReferences).toHaveLength(2);
    expect(remapped[0]?.ingredientReferences).toContain('ing-external');
    expect(remapped[0]?.ingredientReferences).not.toContain('ing-1');
  });
});
