import {
  componentBatchMultiplier,
  expandComponentReferences,
  MAX_COMPONENT_EXPANSION_DEPTH,
  type ComponentIngredientLike,
  type ComponentRecipeLike,
} from './recipeScaling.js';

const ing = (
  id: string,
  name: string,
  quantity: number | null,
  unit: string | null = null,
  sortOrder = 0,
): ComponentIngredientLike => ({
  id,
  sortOrder,
  kind: 'ingredient',
  name,
  quantity,
  unit,
  notes: null,
  isOptional: false,
  componentRecipeId: null,
});

const ref = (
  id: string,
  componentRecipeId: string | null,
  quantity: number | null = 1,
  unit: string | null = 'batch',
  sortOrder = 0,
): ComponentIngredientLike => ({
  id,
  sortOrder,
  kind: 'recipe',
  name: 'component reference',
  quantity,
  unit,
  notes: null,
  isOptional: false,
  componentRecipeId,
});

const dressing: ComponentRecipeLike = {
  id: 'dressing',
  title: 'Yogurt Ranch Dressing',
  servings: 4,
  ingredients: [
    ing('yogurt', 'Greek yogurt', 1, 'cup', 0),
    ing('herbs', 'Dill', 2, 'tbsp', 1),
  ],
};

const resolverFor =
  (recipes: Record<string, ComponentRecipeLike>) => (id: string) =>
    recipes[id] ?? null;

describe('componentBatchMultiplier', () => {
  test('a batch quantity is the multiplier itself (1 = one full batch)', () => {
    expect(componentBatchMultiplier({quantity: 1, unit: 'batch'}, 4)).toBe(1);
    expect(componentBatchMultiplier({quantity: 0.5, unit: null}, 4)).toBe(0.5);
    expect(componentBatchMultiplier({quantity: null, unit: 'recipe'}, 4)).toBe(
      1,
    );
  });

  test('a servings quantity converts through the component servings anchor', () => {
    expect(componentBatchMultiplier({quantity: 4, unit: 'servings'}, 4)).toBe(
      1,
    );
    expect(componentBatchMultiplier({quantity: 2, unit: 'servings'}, 4)).toBe(
      0.5,
    );
    // A missing/invalid anchor falls back to 1 rather than dividing by zero.
    expect(componentBatchMultiplier({quantity: 2, unit: 'servings'}, 0)).toBe(
      2,
    );
  });
});

describe('expandComponentReferences', () => {
  test('plain and heading rows pass through scaled by the parent factor', () => {
    const lines = expandComponentReferences(
      {
        id: 'parent',
        servings: 2,
        ingredients: [
          ing('lettuce', 'Romaine', 1, 'head', 0),
          {...ing('heading', 'For the salad', null, null, 1), kind: 'heading'},
        ],
      },
      2,
    );
    expect(lines).toEqual([
      expect.objectContaining({
        name: 'Romaine',
        quantity: 2,
        kind: 'ingredient',
      }),
      expect.objectContaining({
        name: 'For the salad',
        quantity: null,
        kind: 'heading',
      }),
    ]);
  });

  test('scaling-once regression: parent scale applies exactly once to component ingredients', () => {
    // Mealie's double-scaling bug applied the factor at expansion AND
    // again downstream. Parent scale 2 × 1 batch must give 2 cups of
    // yogurt — never 4 (double) and never 1 (unscaled).
    const lines = expandComponentReferences(
      {id: 'parent', servings: 2, ingredients: [ref('r1', 'dressing', 1)]},
      2,
      resolverFor({dressing}),
    );
    expect(lines.map(l => [l.name, l.quantity])).toEqual([
      ['Greek yogurt', 2],
      ['Dill', 4],
    ]);
    expect(lines[0]).toMatchObject({
      sourceComponentTitle: 'Yogurt Ranch Dressing',
    });
  });

  test('a half batch at parent scale 1 halves component quantities', () => {
    const lines = expandComponentReferences(
      {id: 'parent', servings: 2, ingredients: [ref('r1', 'dressing', 0.5)]},
      1,
      resolverFor({dressing}),
    );
    expect(lines.map(l => l.quantity)).toEqual([0.5, 1]);
  });

  test('a servings-anchored reference expands to the named share of a batch', () => {
    const lines = expandComponentReferences(
      {
        id: 'parent',
        servings: 2,
        ingredients: [ref('r1', 'dressing', 2, 'servings')],
      },
      1,
      resolverFor({dressing}),
    );
    // 2 servings of a 4-serving component = half a batch.
    expect(lines.map(l => l.quantity)).toEqual([0.5, 1]);
  });

  test('nested components expand recursively with factors composed once each', () => {
    const spiceBlend: ComponentRecipeLike = {
      id: 'spice-blend',
      title: 'Ranch Spice Blend',
      servings: 4,
      ingredients: [ing('garlic-powder', 'Garlic powder', 1, 'tbsp', 0)],
    };
    const nestedDressing: ComponentRecipeLike = {
      ...dressing,
      ingredients: [
        ing('yogurt', 'Greek yogurt', 1, 'cup', 0),
        ref('r-spice', 'spice-blend', 2, 'batch', 1),
      ],
    };
    const lines = expandComponentReferences(
      {id: 'parent', servings: 2, ingredients: [ref('r1', 'dressing', 1)]},
      3,
      resolverFor({'dressing': nestedDressing, 'spice-blend': spiceBlend}),
    );
    expect(lines.map(l => [l.name, l.quantity])).toEqual([
      ['Greek yogurt', 3],
      // 3 (parent) × 1 (dressing batch) × 2 (blend batches) × 1 tbsp.
      ['Garlic powder', 6],
    ]);
  });

  test('a deleted or inaccessible component becomes a placeholder, never an error', () => {
    const lines = expandComponentReferences(
      {id: 'parent', servings: 2, ingredients: [ref('r1', 'gone', 1)]},
      1,
      resolverFor({}),
    );
    expect(lines).toEqual([
      expect.objectContaining({
        kind: 'component-unavailable',
        name: 'component unavailable',
        componentRecipeId: 'gone',
        reason: 'missing',
      }),
    ]);
  });

  test('a recipe row with no component id (deleted component, FK nulled) is a placeholder', () => {
    const lines = expandComponentReferences(
      {id: 'parent', servings: 2, ingredients: [ref('r1', null, 1)]},
      1,
      resolverFor({dressing}),
    );
    expect(lines[0]).toMatchObject({
      kind: 'component-unavailable',
      reason: 'missing',
    });
  });

  test('a stored cycle expands to a placeholder instead of recursing forever', () => {
    const a: ComponentRecipeLike = {
      id: 'a',
      title: 'A',
      servings: 1,
      ingredients: [ref('r-b', 'b', 1)],
    };
    const b: ComponentRecipeLike = {
      id: 'b',
      title: 'B',
      servings: 1,
      ingredients: [ref('r-a', 'a', 1)],
    };
    const lines = expandComponentReferences(
      {id: 'parent', servings: 1, ingredients: [ref('r-a', 'a', 1)]},
      1,
      resolverFor({a, b}),
    );
    expect(lines).toEqual([
      expect.objectContaining({kind: 'component-unavailable', reason: 'cycle'}),
    ]);
  });

  test('a self-reference is a cycle placeholder', () => {
    const lines = expandComponentReferences(
      {id: 'parent', servings: 1, ingredients: [ref('r-self', 'parent', 1)]},
      1,
      resolverFor({parent: dressing}),
    );
    expect(lines[0]).toMatchObject({
      kind: 'component-unavailable',
      reason: 'cycle',
    });
  });

  test('expansion stops at the depth cap with a placeholder', () => {
    const chain: Record<string, ComponentRecipeLike> = {};
    for (let i = 0; i <= MAX_COMPONENT_EXPANSION_DEPTH + 2; i += 1) {
      chain[`c${i}`] = {
        id: `c${i}`,
        title: `C${i}`,
        servings: 1,
        ingredients: [ref(`r${i}`, `c${i + 1}`, 1)],
      };
    }
    chain[`c${MAX_COMPONENT_EXPANSION_DEPTH + 3}`] = {
      id: 'leaf',
      title: 'Leaf',
      servings: 1,
      ingredients: [ing('leaf-ing', 'Leaf ingredient', 1)],
    };
    const lines = expandComponentReferences(
      {id: 'parent', servings: 1, ingredients: [ref('r-root', 'c0', 1)]},
      1,
      resolverFor(chain),
    );
    expect(lines).toEqual([
      expect.objectContaining({kind: 'component-unavailable', reason: 'depth'}),
    ]);
  });
});
