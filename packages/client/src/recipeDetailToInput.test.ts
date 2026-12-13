import {
  makeRecipeDetail,
  makeRecipeVersionDetail,
  VERSION_ID,
} from './test/fixtures/recipe.js';
import {
  recipeDetailToInput,
  recipeVersionDetailToInput,
} from './recipeDetailToInput.js';

describe('recipeDetailToInput', () => {
  test('carries a component recipe reference through (#1063)', () => {
    const input = recipeDetailToInput(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-r',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'recipe',
            name: 'Ranch dressing',
            quantity: 1,
            unit: 'batch',
            notes: null,
            isOptional: false,
            componentRecipeId: 'dressing-1',
          },
        ],
      }),
    );
    expect(input.ingredients[0]).toMatchObject({
      kind: 'recipe',
      componentRecipeId: 'dressing-1',
    });
  });

  test('maps detail to input, carrying ingredient ids and instruction links', () => {
    const input = recipeDetailToInput(makeRecipeDetail());
    expect(input.title).toBe('Test Recipe');
    expect(input.ingredients[0]).toEqual({
      key: 'i-1',
      id: 'i-1',
      sortOrder: 0,
      kind: 'ingredient',
      name: 'Flour',
      quantity: 2,
      unit: 'cups',
      notes: null,
      isOptional: false,
    });
    expect(input.instructions[0]).toEqual({
      key: 'ins-1',
      stepNumber: 1,
      kind: 'step',
      title: null,
      body: 'Mix dry ingredients',
      ingredientReferences: [],
    });
    expect(input.tagIds).toEqual(['tag-1']);
  });

  test('passes heading rows and step titles through untouched (#896)', () => {
    const detail = makeRecipeDetail();
    const input = recipeDetailToInput(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-h',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'heading',
            name: 'For the sauce',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
          ...detail.ingredients.map(ingredient => ({
            ...ingredient,
            sortOrder: ingredient.sortOrder + 1,
          })),
        ],
        instructions: [
          {
            id: 'ins-h',
            recipeVersionId: VERSION_ID,
            stepNumber: 1,
            kind: 'heading',
            title: null,
            body: 'Make the sauce',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
          ...detail.instructions.map(instruction => ({
            ...instruction,
            stepNumber: instruction.stepNumber + 1,
            title: 'First step',
          })),
        ],
      }),
    );
    expect(input.ingredients[0]).toMatchObject({
      kind: 'heading',
      name: 'For the sauce',
    });
    expect(input.instructions[0]).toMatchObject({
      kind: 'heading',
      title: null,
      body: 'Make the sauce',
    });
    expect(input.instructions[1]).toMatchObject({
      kind: 'step',
      title: 'First step',
    });
  });

  test('sorts ingredients by sortOrder', () => {
    const input = recipeDetailToInput(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-3',
            recipeVersionId: VERSION_ID,
            sortOrder: 2,
            kind: 'ingredient',
            name: 'Salt',
            quantity: 1,
            unit: 'tsp',
            notes: null,
            isOptional: false,
          },
          {
            id: 'i-1',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'ingredient',
            name: 'Flour',
            quantity: 2,
            unit: 'cups',
            notes: null,
            isOptional: false,
          },
          {
            id: 'i-2',
            recipeVersionId: VERSION_ID,
            sortOrder: 1,
            kind: 'ingredient',
            name: 'Sugar',
            quantity: 1,
            unit: 'cup',
            notes: null,
            isOptional: false,
          },
        ],
      }),
    );
    expect(input.ingredients.map(ing => ing.name)).toEqual([
      'Flour',
      'Sugar',
      'Salt',
    ]);
  });

  test('sorts instructions by stepNumber', () => {
    const input = recipeDetailToInput(
      makeRecipeDetail({
        instructions: [
          {
            id: 'ins-3',
            recipeVersionId: VERSION_ID,
            stepNumber: 3,
            kind: 'step',
            title: null,
            body: 'Serve',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
          {
            id: 'ins-1',
            recipeVersionId: VERSION_ID,
            stepNumber: 1,
            kind: 'step',
            title: null,
            body: 'Prep',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
          {
            id: 'ins-2',
            recipeVersionId: VERSION_ID,
            stepNumber: 2,
            kind: 'step',
            title: null,
            body: 'Cook',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
        ],
      }),
    );
    expect(input.instructions.map(ins => ins.body)).toEqual([
      'Prep',
      'Cook',
      'Serve',
    ]);
  });

  test('maps version detail to input', () => {
    const input = recipeVersionDetailToInput(makeRecipeVersionDetail());
    expect(input.title).toBe('Test Recipe');
    expect(input.tagIds).toEqual(['tag-1']);
  });

  test('maps tips onto the form initial (#635)', () => {
    const versionInput = recipeVersionDetailToInput(
      makeRecipeVersionDetail({tips: ['Tip A', 'Tip B']}),
    );
    expect(versionInput.tips).toEqual(['Tip A', 'Tip B']);
    const recipeInput = recipeDetailToInput(
      makeRecipeDetail({tips: ['Recipe tip']}),
    );
    expect(recipeInput.tips).toEqual(['Recipe tip']);
    expect(recipeDetailToInput(makeRecipeDetail()).tips).toEqual([]);
  });

});

describe('recipeDetailToInput malformed payloads (#1098)', () => {
  test('null ingredients, instructions, and tags map to empty lists instead of throwing', () => {
    const detail = makeRecipeDetail();
    const input = recipeDetailToInput({
      ...detail,
      ingredients: null,
      instructions: null,
      tags: null,
    } as unknown as typeof detail);
    expect(input.ingredients).toEqual([]);
    expect(input.instructions).toEqual([]);
    expect(input.tagIds).toEqual([]);
  });

  test('omitted ingredients, instructions, and tags map to empty lists instead of throwing', () => {
    const detail = makeRecipeDetail();
    const {ingredients: _i, instructions: _s, tags: _t, ...rest} = detail;
    const input = recipeDetailToInput(rest as typeof detail);
    expect(input.ingredients).toEqual([]);
    expect(input.instructions).toEqual([]);
    expect(input.tagIds).toEqual([]);
  });
});

describe('recipeDetailToInput legacy instructions (#779 coverage)', () => {
  test('an instruction stored without ingredientReferences maps to an empty list', () => {
    const detail = makeRecipeDetail();
    const legacyInstructions = detail.instructions.map(
      ({ingredientReferences: _dropped, ...rest}) => rest,
    );
    const input = recipeDetailToInput({
      ...detail,
      instructions: legacyInstructions as typeof detail.instructions,
    });
    expect(input.instructions).toHaveLength(1);
    expect(input.instructions[0]?.ingredientReferences).toEqual([]);
    expect(input.instructions[0]?.body).toBe('Mix dry ingredients');
  });
});
