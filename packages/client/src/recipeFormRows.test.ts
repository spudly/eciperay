import {
  createComponentReferenceRow,
  ensureIngredientRowKeys,
  filterComponentRecipeCandidates,
  ensureInstructionRowKeys,
  toRecipeInputIngredients,
  toRecipeInputInstructions,
} from './recipeFormRows.js';

describe('recipeFormRows', () => {
  test('ensures stable keys for form rows', () => {
    expect(
      ensureIngredientRowKeys([
        {
          sortOrder: 0,
          name: 'Flour',
          quantity: 1,
          unit: 'cup',
          notes: null,
          isOptional: false,
          key: 'ing-1',
        },
      ]),
    ).toEqual([expect.objectContaining({key: 'ing-1', name: 'Flour'})]);
    expect(
      ensureInstructionRowKeys([{stepNumber: 1, body: 'Mix', key: 'step-1'}]),
    ).toEqual([expect.objectContaining({key: 'step-1', body: 'Mix'})]);
  });

  test('generates keys when missing', () => {
    const ingredients = ensureIngredientRowKeys([
      {
        sortOrder: 0,
        name: 'Flour',
        quantity: 1,
        unit: 'cup',
        notes: null,
        isOptional: false,
      },
    ]);
    expect(ingredients[0]?.key).toEqual(expect.any(String));
  });

  test('strips keys when converting back to recipe input rows', () => {
    const ingredients = ensureIngredientRowKeys([
      {
        sortOrder: 5,
        name: 'Salt',
        quantity: 1,
        unit: 'tsp',
        notes: null,
        isOptional: false,
      },
    ]);
    expect(toRecipeInputIngredients(ingredients)).toEqual([
      {
        sortOrder: 0,
        name: 'Salt',
        quantity: 1,
        unit: 'tsp',
        notes: null,
        isOptional: false,
      },
    ]);

    const instructions = ensureInstructionRowKeys([
      {stepNumber: 9, body: 'Serve'},
    ]);
    expect(toRecipeInputInstructions(instructions)).toEqual([
      {stepNumber: 1, body: 'Serve'},
    ]);
  });

  test('heading rows and step titles survive a form round-trip with positions intact (#896)', () => {
    const ingredients = ensureIngredientRowKeys([
      {
        sortOrder: 5,
        kind: 'heading',
        name: 'For the sauce',
        quantity: null,
        unit: null,
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 6,
        name: 'Tomatoes',
        quantity: 2,
        unit: null,
        notes: null,
        isOptional: false,
      },
    ]);
    expect(toRecipeInputIngredients(ingredients)).toEqual([
      {
        sortOrder: 0,
        kind: 'heading',
        name: 'For the sauce',
        quantity: null,
        unit: null,
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 1,
        name: 'Tomatoes',
        quantity: 2,
        unit: null,
        notes: null,
        isOptional: false,
      },
    ]);

    const instructions = ensureInstructionRowKeys([
      {stepNumber: 9, kind: 'heading', title: null, body: 'Make the sauce'},
      {stepNumber: 10, kind: 'step', title: 'Simmer', body: 'Simmer gently.'},
    ]);
    expect(toRecipeInputInstructions(instructions)).toEqual([
      {stepNumber: 1, kind: 'heading', title: null, body: 'Make the sauce'},
      {stepNumber: 2, kind: 'step', title: 'Simmer', body: 'Simmer gently.'},
    ]);
  });
});

describe('component reference form rows (#1063 tranche 2)', () => {
  test('createComponentReferenceRow builds the storage-shaped row', () => {
    const row = createComponentReferenceRow(
      {id: 'dressing-1', title: 'Yogurt Ranch Dressing', servings: 8},
      2,
      3,
    );
    expect(row).toMatchObject({
      kind: 'recipe',
      name: 'Yogurt Ranch Dressing',
      quantity: 2,
      unit: null,
      componentRecipeId: 'dressing-1',
      sortOrder: 3,
    });
    const [input] = toRecipeInputIngredients([row]);
    expect(input).toMatchObject({
      kind: 'recipe',
      componentRecipeId: 'dressing-1',
      quantity: 2,
      unit: null,
    });
    expect(input).not.toHaveProperty('key');
  });

  test('candidates exclude the recipe being edited and filter by title', () => {
    const candidates = [
      {id: 'self', title: 'Garden Salad', servings: 4},
      {id: 'dressing-1', title: 'Yogurt Ranch Dressing', servings: 8},
      {id: 'sauce-1', title: 'Tomato Sauce', servings: 6},
    ];
    expect(
      filterComponentRecipeCandidates(candidates, {
        excludeRecipeId: 'self',
        query: 'ranch',
      }).map(candidate => candidate.id),
    ).toEqual(['dressing-1']);
    expect(
      filterComponentRecipeCandidates(candidates, {excludeRecipeId: 'self'}),
    ).toHaveLength(2);
  });
});
