import {
  assertComponentReferencesValid,
  ComponentReferenceCycleError,
  ComponentReferenceMissingError,
  expandComponentReferences,
  findComponentCycle,
  resolverFromComponentMap,
  type ComponentRecipeLike,
} from './componentRecipeReferences.js';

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

  test('the walk is depth-capped and terminates on a deep acyclic chain', async () => {
    const graph: Record<string, string[]> = {};
    for (let i = 0; i < 50; i += 1) {
      graph[`c${i}`] = [`c${i + 1}`];
    }
    graph['c50'] = [];
    await expect(
      findComponentCycle('parent', ['c0'], graphLoader(graph), 10),
    ).resolves.toBeNull();
  });
});

describe('assertComponentReferencesValid', () => {
  const noQuery = (async () => ({rows: []})) as never;

  test('plain ingredients need no graph access', async () => {
    await expect(
      assertComponentReferencesValid(
        'parent',
        [{kind: 'ingredient', componentRecipeId: null}],
        noQuery,
      ),
    ).resolves.toBeUndefined();
  });

  test('a recipe row without a component id is rejected', async () => {
    await expect(
      assertComponentReferencesValid(
        'parent',
        [{kind: 'recipe', componentRecipeId: null}],
        noQuery,
      ),
    ).rejects.toBeInstanceOf(ComponentReferenceMissingError);
  });

  test('a direct cycle is rejected on save', async () => {
    const queryFn = (async (sql: string) => {
      void sql;
      return {rows: [{component_recipe_id: 'parent'}]};
    }) as never;
    await expect(
      assertComponentReferencesValid(
        'parent',
        [{kind: 'recipe', componentRecipeId: 'dressing'}],
        queryFn,
      ),
    ).rejects.toBeInstanceOf(ComponentReferenceCycleError);
  });

  test('a transitive cycle is rejected on save', async () => {
    const outgoing: Record<string, string[]> = {a: ['b'], b: ['parent']};
    // The validator queries by recipe id in $1; the fake keys off the
    // parameter rather than the SQL text.
    const queryFn = (async (_sql: string, params: unknown[]) => {
      const id = params[0] as string;
      return {
        rows: (outgoing[id] ?? []).map(component_recipe_id => ({
          component_recipe_id,
        })),
      };
    }) as never;
    await expect(
      assertComponentReferencesValid(
        'parent',
        [{kind: 'recipe', componentRecipeId: 'a'}],
        queryFn,
      ),
    ).rejects.toBeInstanceOf(ComponentReferenceCycleError);
  });

  test('an acyclic reference passes', async () => {
    const queryFn = (async () => ({rows: []})) as never;
    await expect(
      assertComponentReferencesValid(
        'parent',
        [{kind: 'recipe', componentRecipeId: 'dressing'}],
        queryFn,
      ),
    ).resolves.toBeUndefined();
  });
});

describe('server expansion mirror', () => {
  const dressing: ComponentRecipeLike = {
    id: 'dressing',
    title: 'Yogurt Ranch Dressing',
    servings: 4,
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
    ],
  };

  test('expands through the shared client function, scaled once', () => {
    const lines = expandComponentReferences(
      {
        id: 'parent',
        servings: 2,
        ingredients: [
          {
            id: 'r1',
            sortOrder: 0,
            kind: 'recipe',
            name: 'component reference',
            quantity: 1,
            unit: 'batch',
            notes: null,
            isOptional: false,
            componentRecipeId: 'dressing',
          },
        ],
      },
      2,
      resolverFromComponentMap(new Map([['dressing', dressing]])),
    );
    expect(lines.map(l => [l.name, l.quantity])).toEqual([['Greek yogurt', 2]]);
  });

  test('a component absent from the map (deleted/inaccessible) is a placeholder', () => {
    const lines = expandComponentReferences(
      {
        id: 'parent',
        servings: 2,
        ingredients: [
          {
            id: 'r1',
            sortOrder: 0,
            kind: 'recipe',
            name: 'component reference',
            quantity: 1,
            unit: 'batch',
            notes: null,
            isOptional: false,
            componentRecipeId: 'gone',
          },
        ],
      },
      1,
      resolverFromComponentMap(new Map()),
    );
    expect(lines[0]).toMatchObject({
      kind: 'component-unavailable',
      name: 'component unavailable',
      reason: 'missing',
    });
  });
});
