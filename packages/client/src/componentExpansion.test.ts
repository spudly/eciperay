import {
  componentScaleFactor,
  expandRecipeIngredients,
  expansionIsPartial,
  MAX_COMPONENT_EXPANSION_DEPTH,
  type ComponentIngredientLike,
  type ComponentRecipeLike,
} from './componentExpansion.js';

/**
 * Shared expansion vectors (#1063 tranche 1, revised plan): this case
 * table is mirrored verbatim in the server twin's test
 * (packages/server/src/lib/expandComponentIngredients.test.ts) so the
 * client and server expansion paths can never drift apart. The worked
 * example is the plan's motivating case: Yogurt Ranch Dressing makes 8
 * servings; Garden Salad (4 servings) references 2 servings of it.
 */

type IngArgs = {
  id: string;
  name: string;
  quantity: number | null;
  unit?: string | null;
  sortOrder?: number;
};

const ing = ({
  id,
  name,
  quantity,
  unit = null,
  sortOrder = 0,
}: IngArgs): ComponentIngredientLike => ({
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

type RefArgs = {
  id: string;
  componentRecipeId: string | null;
  quantity?: number | null;
  sortOrder?: number;
};

const ref = ({
  id,
  componentRecipeId,
  quantity = 2,
  sortOrder = 0,
}: RefArgs): ComponentIngredientLike => ({
  id,
  sortOrder,
  kind: 'recipe',
  name: 'Yogurt Ranch Dressing',
  quantity,
  unit: null,
  notes: null,
  isOptional: false,
  componentRecipeId,
});

const dressing: ComponentRecipeLike = {
  id: 'dressing',
  title: 'Yogurt Ranch Dressing',
  servings: 8,
  ingredients: [
    ing({id: 'yogurt', name: 'Greek yogurt', quantity: 1, unit: 'cup', sortOrder: 0}),
    ing({id: 'dill', name: 'Dill', quantity: 2, unit: 'tbsp', sortOrder: 1}),
  ],
};

const salad = {
  id: 'salad',
  servings: 4,
  ingredients: [
    ing({id: 'lettuce', name: 'Romaine', quantity: 1, unit: 'head', sortOrder: 0}),
    ref({id: 'r1', componentRecipeId: 'dressing', quantity: 2, sortOrder: 1}),
  ],
};

const resolverFor =
  (recipes: Record<string, ComponentRecipeLike>) => (id: string) =>
    recipes[id] ?? null;

describe('componentScaleFactor — the one quantity rule', () => {
  test('componentScale = parentScale × (referenceServings ÷ componentServings)', () => {
    expect(componentScaleFactor(1, 2, 8)).toBe(0.25);
    expect(componentScaleFactor(2, 2, 8)).toBe(0.5);
    expect(componentScaleFactor(0.5, 2, 8)).toBe(0.125);
    expect(componentScaleFactor(3, 2, 8)).toBe(0.75);
  });

  test('a fractional reference servings scales fractionally', () => {
    expect(componentScaleFactor(1, 0.5, 8)).toBe(0.0625);
  });

  test('a null reference quantity reads as the full component yield', () => {
    expect(componentScaleFactor(2, null, 8)).toBe(2);
  });

  test('a missing servings anchor falls back to 1 rather than dividing by zero', () => {
    expect(componentScaleFactor(1, 2, 0)).toBe(2);
  });
});

describe('expandRecipeIngredients — shared vectors', () => {
  test('worked example: salad at its own servings pulls a quarter batch of dressing', () => {
    const lines = expandRecipeIngredients(salad, 4, resolverFor({dressing}));
    expect(lines.map(l => [l.name, l.quantity])).toEqual([
      ['Romaine', 1],
      ['Greek yogurt', 0.25],
      ['Dill', 0.5],
    ]);
    expect(expansionIsPartial(lines)).toBe(false);
  });

  test('Mealie double-scaling regression: salad doubled scales component ingredients exactly once', () => {
    // Mealie PR #7537 multiplied at expansion and again downstream:
    // doubling the salad must give yogurt × 0.5 (2 × 2/8), never × 1.0.
    const lines = expandRecipeIngredients(salad, 8, resolverFor({dressing}));
    expect(lines.map(l => [l.name, l.quantity])).toEqual([
      ['Romaine', 2],
      ['Greek yogurt', 0.5],
      ['Dill', 1],
    ]);
  });

  test('parent scale 0.5 and 3 compose through the same rule', () => {
    const halved = expandRecipeIngredients(salad, 2, resolverFor({dressing}));
    expect(halved.map(l => l.quantity)).toEqual([0.5, 0.125, 0.25]);
    const tripled = expandRecipeIngredients(salad, 12, resolverFor({dressing}));
    expect(tripled.map(l => l.quantity)).toEqual([3, 0.75, 1.5]);
  });

  test('expanded lines are tagged with their component provenance', () => {
    const lines = expandRecipeIngredients(salad, 4, resolverFor({dressing}));
    expect(lines[0]).toMatchObject({viaComponent: null});
    expect(lines[1]).toMatchObject({
      viaComponent: {
        recipeId: 'dressing',
        title: 'Yogurt Ranch Dressing',
        referenceServings: 2,
      },
    });
  });

  test('nested components (depth 2) compose factors once each', () => {
    const spiceBlend: ComponentRecipeLike = {
      id: 'spice-blend',
      title: 'Ranch Spice Blend',
      servings: 4,
      ingredients: [
        ing({id: 'garlic-powder', name: 'Garlic powder', quantity: 4, unit: 'tbsp', sortOrder: 0}),
      ],
    };
    const nestedDressing: ComponentRecipeLike = {
      ...dressing,
      ingredients: [
        ing({id: 'yogurt', name: 'Greek yogurt', quantity: 1, unit: 'cup', sortOrder: 0}),
        ref({id: 'r-spice', componentRecipeId: 'spice-blend', quantity: 2, sortOrder: 1}),
      ],
    };
    const lines = expandRecipeIngredients(
      salad,
      4,
      resolverFor({dressing: nestedDressing, 'spice-blend': spiceBlend}),
    );
    expect(lines.map(l => [l.name, l.quantity])).toEqual([
      ['Romaine', 1],
      ['Greek yogurt', 0.25],
      // 0.25 (dressing scale) × 2/4 (blend reference) × 4 tbsp.
      ['Garlic powder', 0.5],
    ]);
    expect(lines[2]).toMatchObject({
      viaComponent: {recipeId: 'spice-blend', referenceServings: 2},
    });
  });

  test('a deleted component degrades to a snapshot-named placeholder and flags the result partial', () => {
    const lines = expandRecipeIngredients(salad, 4, resolverFor({}));
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatchObject({
      kind: 'component-unavailable',
      name: 'Yogurt Ranch Dressing',
      componentRecipeId: 'dressing',
      reason: 'missing',
    });
    expect(expansionIsPartial(lines)).toBe(true);
  });

  test('an inaccessible (private, non-owner) component is indistinguishable from a deleted one', () => {
    // The resolver is the access boundary: what the reader may not read
    // resolves to null, exactly like a deletion — no private content leaks.
    const lines = expandRecipeIngredients(salad, 4, () => null);
    expect(lines[1]).toMatchObject({
      kind: 'component-unavailable',
      reason: 'missing',
    });
  });

  test('a recipe row whose component was deleted (FK nulled the id) is a placeholder', () => {
    const orphaned = {
      ...salad,
      ingredients: [ref({id: 'r1', componentRecipeId: null, quantity: 2})],
    };
    const lines = expandRecipeIngredients(orphaned, 4, resolverFor({dressing}));
    expect(lines[0]).toMatchObject({
      kind: 'component-unavailable',
      reason: 'missing',
    });
  });

  test('a stored cycle A→B→A expands to a placeholder instead of recursing forever', () => {
    const a: ComponentRecipeLike = {
      id: 'a',
      title: 'A',
      servings: 1,
      ingredients: [ref({id: 'r-b', componentRecipeId: 'b', quantity: 1})],
    };
    const b: ComponentRecipeLike = {
      id: 'b',
      title: 'B',
      servings: 1,
      ingredients: [ref({id: 'r-a', componentRecipeId: 'a', quantity: 1})],
    };
    const parent = {
      id: 'parent',
      servings: 1,
      ingredients: [ref({id: 'r-a', componentRecipeId: 'a', quantity: 1})],
    };
    const lines = expandRecipeIngredients(parent, 1, resolverFor({a, b}));
    expect(lines).toEqual([
      expect.objectContaining({kind: 'component-unavailable', reason: 'cycle'}),
    ]);
  });

  test('a self-reference is a cycle placeholder', () => {
    const parent = {
      id: 'parent',
      servings: 1,
      ingredients: [ref({id: 'r-self', componentRecipeId: 'parent', quantity: 1})],
    };
    const lines = expandRecipeIngredients(parent, 1, resolverFor({parent: dressing}));
    expect(lines[0]).toMatchObject({
      kind: 'component-unavailable',
      reason: 'cycle',
    });
  });

  test('expansion stops at the depth cap of 5 with a placeholder', () => {
    expect(MAX_COMPONENT_EXPANSION_DEPTH).toBe(5);
    const chain: Record<string, ComponentRecipeLike> = {};
    for (let i = 0; i <= MAX_COMPONENT_EXPANSION_DEPTH + 2; i += 1) {
      chain[`c${i}`] = {
        id: `c${i}`,
        title: `C${i}`,
        servings: 1,
        ingredients: [ref({id: `r${i}`, componentRecipeId: `c${i + 1}`, quantity: 1})],
      };
    }
    chain[`c${MAX_COMPONENT_EXPANSION_DEPTH + 3}`] = {
      id: 'leaf',
      title: 'Leaf',
      servings: 1,
      ingredients: [ing({id: 'leaf-ing', name: 'Leaf ingredient', quantity: 1})],
    };
    const parent = {
      id: 'parent',
      servings: 1,
      ingredients: [ref({id: 'r-root', componentRecipeId: 'c0', quantity: 1})],
    };
    const lines = expandRecipeIngredients(parent, 1, resolverFor(chain));
    expect(lines).toEqual([
      expect.objectContaining({kind: 'component-unavailable', reason: 'depth'}),
    ]);
  });

  test('plain and heading rows pass through scaled by the parent factor only', () => {
    const parent = {
      id: 'parent',
      servings: 2,
      ingredients: [
        ing({id: 'lettuce', name: 'Romaine', quantity: 1, unit: 'head', sortOrder: 0}),
        {
          ...ing({id: 'heading', name: 'For the salad', quantity: null, sortOrder: 1}),
          kind: 'heading',
        },
      ],
    };
    const lines = expandRecipeIngredients(parent, 4);
    expect(lines).toEqual([
      expect.objectContaining({name: 'Romaine', quantity: 2, kind: 'ingredient'}),
      expect.objectContaining({name: 'For the salad', quantity: null, kind: 'heading'}),
    ]);
  });

  test('a component without a title falls back to the reference row snapshot name', () => {
    const untitled: ComponentRecipeLike = {
      id: 'sauce',
      servings: 2,
      ingredients: [ing({id: 'oil', name: 'Oil', quantity: 1, unit: 'tbsp'})],
    };
    const parent = {
      id: 'parent',
      servings: 1,
      ingredients: [ref({id: 'r1', componentRecipeId: 'sauce', quantity: 1})],
    };
    const lines = expandRecipeIngredients(parent, 1, resolverFor({sauce: untitled}));
    expect(lines[0]).toMatchObject({
      name: 'Oil',
      viaComponent: {recipeId: 'sauce', title: 'Yogurt Ranch Dressing'},
    });
  });
test('a row without a kind expands as a plain ingredient', () => {
    const kindless: ComponentIngredientLike = {
      id: 'salt',
      sortOrder: 0,
      name: 'Salt',
      quantity: 1,
      unit: 'tsp',
      notes: null,
      isOptional: false,
    };
    const lines = expandRecipeIngredients(
      {id: 'parent', servings: 1, ingredients: [kindless]},
      2,
    );
    expect(lines).toEqual([
      expect.objectContaining({kind: 'ingredient', name: 'Salt', quantity: 2}),
    ]);
  });

  test('a parent with no servings anchor and no id expands at factor 1', () => {
    const lines = expandRecipeIngredients(
      {servings: 0, ingredients: [ing({id: 'salt', name: 'Salt', quantity: 3})]},
      8,
    );
    expect(lines[0]).toMatchObject({name: 'Salt', quantity: 3});
  });

  test('a reference with no quantity pulls the full component yield', () => {
    const parent = {
      ...salad,
      ingredients: [ref({id: 'r1', componentRecipeId: 'dressing', quantity: null})],
    };
    const lines = expandRecipeIngredients(parent, 4, resolverFor({dressing}));
    expect(lines.map(l => l.quantity)).toEqual([1, 2]);
    expect(lines[0]).toMatchObject({
      viaComponent: {recipeId: 'dressing', referenceServings: 8},
    });
  });

  test('a placeholder with an empty snapshot name falls back to a generic label', () => {
    const parent = {
      ...salad,
      ingredients: [
        {...ref({id: 'r1', componentRecipeId: 'gone', quantity: 1}), name: ''},
      ],
    };
    const lines = expandRecipeIngredients(parent, 4, resolverFor({}));
    expect(lines[0]).toMatchObject({
      kind: 'component-unavailable',
      name: 'component unavailable',
    });
  });
});
