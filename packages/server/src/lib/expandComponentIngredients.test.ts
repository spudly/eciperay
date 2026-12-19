import type {IngredientInput} from '@eciperay/types';

import {
  ComponentReferenceCycleError,
  ComponentReferenceInaccessibleError,
  ComponentReferenceMissingError,
  expandRecipeIngredients,
  findComponentCycle,
  loadComponentParents,
  loadComponentRecipeMap,
  markReferencingParentsNutritionPending,
  prepareComponentReferenceRows,
  scheduleReferencingParentsNutritionPending,
  resolverFromComponentMap,
  type ComponentRecipeLike,
} from './expandComponentIngredients.js';

const graphLoader =
  (graph: Record<string, string[]>) =>
  async (recipeId: string): Promise<string[] | null> =>
    graph[recipeId] ?? null;

describe('findComponentCycle', () => {
  test('no cycle for an acyclic reference', async () => {
    await expect(
      findComponentCycle('parent', ['dressing'], graphLoader({dressing: []})),
    ).resolves.toBeNull();
  });

  test('direct self-reference is a cycle', async () => {
    await expect(
      findComponentCycle('parent', ['parent'], graphLoader({})),
    ).resolves.toEqual(['parent', 'parent']);
  });

  test('direct mutual reference is a cycle', async () => {
    await expect(
      findComponentCycle(
        'parent',
        ['dressing'],
        graphLoader({dressing: ['parent']}),
      ),
    ).resolves.toEqual(['parent', 'dressing', 'parent']);
  });

  test('transitive cycle through an intermediate is detected', async () => {
    await expect(
      findComponentCycle(
        'parent',
        ['a'],
        graphLoader({a: ['b'], b: ['parent']}),
      ),
    ).resolves.toEqual(['parent', 'a', 'b', 'parent']);
  });

  test('a deleted or inaccessible component cannot close a cycle', async () => {
    await expect(
      findComponentCycle('parent', ['gone'], graphLoader({})),
    ).resolves.toBeNull();
  });

  test('the walk is depth-capped at 5 by default and terminates on a deep acyclic chain', async () => {
    const graph: Record<string, string[]> = {};
    for (let i = 0; i < 50; i += 1) {
      graph[`c${i}`] = [`c${i + 1}`];
    }
    graph['c50'] = [];
    await expect(
      findComponentCycle('parent', ['c0'], graphLoader(graph)),
    ).resolves.toBeNull();
  });
});

type AccessRow = {owner_user_id: string; visibility: string; title: string | null};

/**
 * Fake query dispatching on the SQL shape: the access lookup (owner /
 * visibility / title) answers from `access`, the reference-graph lookup
 * answers from `outgoing`.
 */
const fakeQuery =
  (access: Record<string, AccessRow>, outgoing: Record<string, string[]> = {}) =>
  (async (sql: string, params: unknown[]) => {
    const id = params[0] as string;
    if (sql.includes('owner_user_id')) {
      const row = access[id];
      return {rows: row ? [row] : []};
    }
    return {
      rows: (outgoing[id] ?? []).map(component_recipe_id => ({
        component_recipe_id,
      })),
    };
  }) as never;

const recipeRow = (
  overrides: Partial<IngredientInput> = {},
): IngredientInput => ({
  sortOrder: 0,
  kind: 'recipe',
  name: 'stale snapshot name',
  quantity: 2,
  unit: 'servings',
  notes: null,
  isOptional: false,
  componentRecipeId: 'dressing',
  ...overrides,
});

const ownDressing: AccessRow = {
  owner_user_id: 'owner-1',
  visibility: 'private',
  title: 'Yogurt Ranch Dressing',
};

describe('prepareComponentReferenceRows — validation', () => {
  test('plain ingredients need no graph access', async () => {
    const plain: IngredientInput = {
      sortOrder: 0,
      kind: 'ingredient',
      name: 'Salt',
      quantity: 1,
      unit: 'tsp',
      notes: null,
      isOptional: false,
      componentRecipeId: null,
    };
    const queryFn = (async () => {
      throw new Error('must not query');
    }) as never;
    await expect(
      prepareComponentReferenceRows('parent', [plain], 'owner-1', queryFn),
    ).resolves.toEqual([plain]);
  });

  test('a recipe row without a component id is rejected', async () => {
    const noQuery = (async () => ({rows: []})) as never;
    await expect(
      prepareComponentReferenceRows(
        'parent',
        [recipeRow({componentRecipeId: null})],
        'owner-1',
        noQuery,
      ),
    ).rejects.toBeInstanceOf(ComponentReferenceMissingError);
  });

  test('a direct cycle is rejected on save', async () => {
    const queryFn = fakeQuery({dressing: ownDressing}, {dressing: ['parent']});
    await expect(
      prepareComponentReferenceRows('parent', [recipeRow()], 'owner-1', queryFn),
    ).rejects.toBeInstanceOf(ComponentReferenceCycleError);
  });

  test('a transitive cycle is rejected on save', async () => {
    const queryFn = fakeQuery({a: ownDressing}, {a: ['b'], b: ['parent']});
    await expect(
      prepareComponentReferenceRows(
        'parent',
        [recipeRow({componentRecipeId: 'a'})],
        'owner-1',
        queryFn,
      ),
    ).rejects.toBeInstanceOf(ComponentReferenceCycleError);
  });

  test('an acyclic reference passes', async () => {
    const queryFn = fakeQuery({dressing: ownDressing});
    await expect(
      prepareComponentReferenceRows('parent', [recipeRow()], 'owner-1', queryFn),
    ).resolves.toHaveLength(1);
  });
});

describe('prepareComponentReferenceRows — readability + normalization', () => {
  test("the owner's own private component is referenceable", async () => {
    const queryFn = fakeQuery({dressing: ownDressing});
    await expect(
      prepareComponentReferenceRows('parent', [recipeRow()], 'owner-1', queryFn),
    ).resolves.toHaveLength(1);
  });

  test("another owner's public component is referenceable", async () => {
    const queryFn = fakeQuery({
      dressing: {owner_user_id: 'someone-else', visibility: 'public', title: 'Dressing'},
    });
    await expect(
      prepareComponentReferenceRows('parent', [recipeRow()], 'owner-1', queryFn),
    ).resolves.toHaveLength(1);
  });

  test("another owner's private component is rejected — no leak through a parent", async () => {
    const queryFn = fakeQuery({
      dressing: {owner_user_id: 'someone-else', visibility: 'private', title: 'Secret Sauce'},
    });
    await expect(
      prepareComponentReferenceRows('parent', [recipeRow()], 'owner-1', queryFn),
    ).rejects.toBeInstanceOf(ComponentReferenceInaccessibleError);
  });

  test('a component that does not exist is rejected at save time', async () => {
    const queryFn = fakeQuery({});
    await expect(
      prepareComponentReferenceRows('parent', [recipeRow()], 'owner-1', queryFn),
    ).rejects.toBeInstanceOf(ComponentReferenceInaccessibleError);
  });

  test('recipe rows are normalized: snapshot name refreshed, unit nulled', async () => {
    const queryFn = fakeQuery({dressing: ownDressing});
    const rows = await prepareComponentReferenceRows(
      'parent',
      [recipeRow()],
      'owner-1',
      queryFn,
    );
    expect(rows[0]).toMatchObject({
      kind: 'recipe',
      name: 'Yogurt Ranch Dressing',
      unit: null,
      quantity: 2,
      componentRecipeId: 'dressing',
    });
  });

});

describe('server expansion — shared vectors with the client suite', () => {
  // Identical fixtures and expectations to
  // packages/client/src/componentExpansion.test.ts: Yogurt Ranch Dressing
  // makes 8 servings; Garden Salad (4 servings) references 2 servings.
  const dressing: ComponentRecipeLike = {
    id: 'dressing',
    title: 'Yogurt Ranch Dressing',
    servings: 8,
    ingredients: [
      {
        id: 'yogurt',
        sortOrder: 0,
        kind: 'ingredient',
        name: 'Greek yogurt',
        quantity: 1,
        unit: 'cup',
        notes: null,
        isOptional: false,
        componentRecipeId: null,
      },
      {
        id: 'dill',
        sortOrder: 1,
        kind: 'ingredient',
        name: 'Dill',
        quantity: 2,
        unit: 'tbsp',
        notes: null,
        isOptional: false,
        componentRecipeId: null,
      },
    ],
  };

  const salad = {
    id: 'salad',
    servings: 4,
    ingredients: [
      {
        id: 'lettuce',
        sortOrder: 0,
        kind: 'ingredient' as const,
        name: 'Romaine',
        quantity: 1,
        unit: 'head',
        notes: null,
        isOptional: false,
        componentRecipeId: null,
      },
      {
        id: 'r1',
        sortOrder: 1,
        kind: 'recipe' as const,
        name: 'Yogurt Ranch Dressing',
        quantity: 2,
        unit: null,
        notes: null,
        isOptional: false,
        componentRecipeId: 'dressing',
      },
    ],
  };

  test('worked example: salad at its own servings pulls a quarter batch of dressing', () => {
    const lines = expandRecipeIngredients(
      salad,
      4,
      resolverFromComponentMap(new Map([['dressing', dressing]])),
    );
    expect(lines.map(l => [l.name, l.quantity])).toEqual([
      ['Romaine', 1],
      ['Greek yogurt', 0.25],
      ['Dill', 0.5],
    ]);
  });

  test('Mealie double-scaling regression: salad doubled scales component ingredients exactly once', () => {
    const lines = expandRecipeIngredients(
      salad,
      8,
      resolverFromComponentMap(new Map([['dressing', dressing]])),
    );
    expect(lines.map(l => [l.name, l.quantity])).toEqual([
      ['Romaine', 2],
      ['Greek yogurt', 0.5],
      ['Dill', 1],
    ]);
    expect(lines[1]).toMatchObject({
      viaComponent: {
        recipeId: 'dressing',
        title: 'Yogurt Ranch Dressing',
        referenceServings: 2,
      },
    });
  });

  test('a component absent from the map (deleted/inaccessible) is a placeholder', () => {
    const lines = expandRecipeIngredients(
      salad,
      4,
      resolverFromComponentMap(new Map()),
    );
    expect(lines[1]).toMatchObject({
      kind: 'component-unavailable',
      name: 'Yogurt Ranch Dressing',
      reason: 'missing',
    });
  });
});

describe('expandComponentIngredients coverage edges (#1285)', () => {
  test('prepareComponentReferenceRows passes plain rows through alongside a recipe row', async () => {
    const plain: IngredientInput = {
      sortOrder: 1,
      kind: 'ingredient',
      name: 'Salt',
      quantity: 1,
      unit: 'tsp',
      notes: null,
      isOptional: false,
      componentRecipeId: null,
    };
    const rows = await prepareComponentReferenceRows(
      'parent',
      [recipeRow(), plain],
      'owner-1',
      fakeQuery({dressing: ownDressing}),
    );
    expect(rows[1]).toEqual(plain);
    expect(rows[0]).toMatchObject({name: 'Yogurt Ranch Dressing', unit: null});
  });

  test('prepareComponentReferenceRows accepts a bare-array graph query result', async () => {
    const arrayQuery = (async (sql: string, params: unknown[]) => {
      const id = params[0] as string;
      if (sql.includes('owner_user_id')) {
        const row = {dressing: ownDressing}[id];
        return {rows: row ? [row] : []};
      }
      // rowsOf must also accept a driver result shaped as a bare array.
      return [];
    }) as never;
    const rows = await prepareComponentReferenceRows(
      'parent',
      [recipeRow()],
      'owner-1',
      arrayQuery,
    );
    expect(rows[0]).toMatchObject({name: 'Yogurt Ranch Dressing'});
  });

  test('loadComponentRecipeMap loads nested components once and skips already-loaded ids', async () => {
    const componentRow = (
      recipeId: string,
      title: string,
      nestedId: string | null,
    ) => ({
      recipe_id: recipeId,
      title,
      servings: 2,
      ingredient_id: `${recipeId}-ing`,
      sort_order: 0,
      kind: 'recipe',
      name: title,
      quantity: 1,
      unit: null,
      notes: null,
      is_optional: false,
      component_recipe_id: nestedId,
    });
    const data: Record<string, Record<string, unknown>[]> = {
      // A nests B; B nests C. Roots already include B, so the second
      // frontier visit to B must be skipped, and C loads exactly once.
      a: [componentRow('a', 'A', 'b')],
      b: [componentRow('b', 'B', 'c')],
      c: [
        {
          ...componentRow('c', 'C', null),
          kind: 'ingredient',
          component_recipe_id: null,
        },
      ],
    };
    const counts: Record<string, number> = {};
    const query = (async (_sql: string, params: unknown[]) => {
      const id = params[0] as string;
      counts[id] = (counts[id] ?? 0) + 1;
      return {rows: data[id] ?? []};
    }) as never;
    const map = await loadComponentRecipeMap(
      [{componentRecipeId: 'a'}, {componentRecipeId: 'b'}],
      'owner-1',
      query,
    );
    expect([...map.keys()].sort()).toEqual(['a', 'b', 'c']);
    expect(counts).toEqual({a: 1, b: 1, c: 1});
  });

  test('scheduleReferencingParentsNutritionPending swallows a failed stale-marking outside Jest', async () => {
    const originalWorkerId = process.env['JEST_WORKER_ID'];
    delete process.env['JEST_WORKER_ID'];
    const originalSetImmediate = global.setImmediate;
    let deferred: (() => void) | undefined;
    global.setImmediate = ((callback: () => void) => {
      deferred = callback;
      return 0;
    }) as never;
    try {
      const failingQuery = (async () => {
        throw new Error('db down');
      }) as never;
      scheduleReferencingParentsNutritionPending('dressing', failingQuery);
      expect(deferred).toBeDefined();
      deferred?.();
      // Let the rejected promise settle into the catch handler.
      await new Promise(resolve => {
        originalSetImmediate(resolve);
      });
    } finally {
      global.setImmediate = originalSetImmediate;
      if (originalWorkerId !== undefined) {
        process.env['JEST_WORKER_ID'] = originalWorkerId;
      }
    }
  });
});

describe('component map and parent helpers (#1285 tranche 7)', () => {
  test('loadComponentRecipeMap skips a component whose recipe row is gone', async () => {
    const query = (async () => ({rows: []})) as never;
    const map = await loadComponentRecipeMap(
      [{componentRecipeId: 'gone'}],
      'owner-1',
      query,
    );
    expect(map.size).toBe(0);
  });

  test('loadComponentParents maps the parent rows', async () => {
    const query = (async () => ({
      rows: [
        {recipe_id: 'parent-1', title: 'Tacos'},
        {recipe_id: 'parent-2', title: 'Bowls'},
      ],
    })) as never;
    await expect(
      loadComponentParents('dressing', 'owner-1', query),
    ).resolves.toEqual([
      {recipeId: 'parent-1', title: 'Tacos'},
      {recipeId: 'parent-2', title: 'Bowls'},
    ]);
  });

  test('markReferencingParentsNutritionPending runs the stale-marking update', async () => {
    const seen: unknown[][] = [];
    const query = (async (sql: string, params: unknown[]) => {
      seen.push([sql, params]);
      return {rows: []};
    }) as never;
    await markReferencingParentsNutritionPending('dressing', query);
    expect(seen).toHaveLength(1);
    expect(String(seen[0]?.[0])).toContain('nutrition_status');
    expect(seen[0]?.[1]).toEqual(['dressing']);
  });

  test('scheduleReferencingParentsNutritionPending is a no-op under Jest', () => {
    let calls = 0;
    const query = (async () => {
      calls += 1;
      return {rows: []};
    }) as never;
    scheduleReferencingParentsNutritionPending('dressing', query);
    expect(calls).toBe(0);
  });
});

describe('expandComponentIngredients nullish edges (#1285 tranche 8)', () => {
  test('prepareComponentReferenceRows passes a kind-less row through alongside a recipe row', async () => {
    const kindless = {
      ...recipeRow(),
      kind: null as unknown as IngredientInput['kind'],
      name: 'Salt',
      componentRecipeId: null,
    };
    const rows = await prepareComponentReferenceRows(
      'parent',
      [recipeRow(), kindless],
      'owner-1',
      fakeQuery({dressing: ownDressing}),
    );
    expect(rows[1]).toEqual(kindless);
    expect(rows[0]).toMatchObject({name: 'Yogurt Ranch Dressing', unit: null});
  });

  test('prepareComponentReferenceRows keeps the snapshot name when the component title is null', async () => {
    const rows = await prepareComponentReferenceRows(
      'parent',
      [recipeRow()],
      'owner-1',
      fakeQuery({dressing: {...ownDressing, title: null}}),
    );
    expect(rows[0]).toMatchObject({name: 'stale snapshot name', unit: null});
  });

  test('prepareComponentReferenceRows tolerates a graph result with no rows array', async () => {
    const query = (async (sql: string) => {
      if (sql.includes('owner_user_id')) {
        return {rows: [ownDressing]};
      }
      return {rows: 'not-an-array'};
    }) as never;
    const rows = await prepareComponentReferenceRows('parent', [recipeRow()], 'owner-1', query);
    expect(rows[0]).toMatchObject({name: 'Yogurt Ranch Dressing'});
  });

  test('loadComponentRecipeMap maps a null ingredient name to an empty string', async () => {
    const query = (async () => ({
      rows: [
        {
          recipe_id: 'comp-1',
          title: 'Comp',
          servings: 2,
          ingredient_id: 'ing-1',
          sort_order: 0,
          kind: 'ingredient',
          name: null,
          quantity: 1,
          unit: null,
          notes: null,
          is_optional: false,
          component_recipe_id: null,
        },
      ],
    })) as never;
    const map = await loadComponentRecipeMap([{componentRecipeId: 'comp-1'}], 'owner-1', query);
    expect(map.get('comp-1')?.ingredients[0]?.name).toBe('');
  });
});
