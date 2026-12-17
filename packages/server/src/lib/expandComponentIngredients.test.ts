import type {IngredientInput} from '@eciperay/types';

import {
  ComponentReferenceCycleError,
  ComponentReferenceInaccessibleError,
  ComponentReferenceMissingError,
  expandRecipeIngredients,
  findComponentCycle,
  prepareComponentReferenceRows,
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
