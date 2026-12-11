import type {RecipeVersionInput} from '@eciperay/types';

import {
  parseProposedRecipe,
  recipePreviewViewData,
  sortedPreviewIngredients,
  sortedPreviewInstructions,
} from './recipeInputPreview.js';

describe('parseProposedRecipe', () => {
  const recipe: RecipeVersionInput = {
    title: 'Pasta',
    description: 'Creamy pasta',
    servings: 4,
    prepTimeMin: 10,
    cookTimeMin: 20,
    totalTimeMin: null,
    imageUrl: null,
    sourceUrl: null,
    ingredients: [
      {
        sortOrder: 0,
        name: 'pasta',
        quantity: 400,
        unit: 'g',
        notes: null,
        isOptional: false,
      },
    ],
    instructions: [{stepNumber: 1, body: 'Cook'}],
    tagIds: ['tag-1'],
  };

  test('returns null for missing or invalid values', () => {
    expect(parseProposedRecipe(null)).toBeNull();
    expect(parseProposedRecipe()).toBeNull();
    expect(parseProposedRecipe({})).toBeNull();
    expect(
      parseProposedRecipe({title: 1, ingredients: [], instructions: []}),
    ).toBeNull();
    expect(
      parseProposedRecipe({
        title: 'Pasta',
        ingredients: 'nope',
        instructions: [],
      }),
    ).toBeNull();
    expect(
      parseProposedRecipe({
        title: 'Pasta',
        ingredients: [],
        instructions: 'nope',
      }),
    ).toBeNull();
  });

  test('parses a valid proposed recipe', () => {
    expect(
      parseProposedRecipe(recipe as unknown as Record<string, unknown>),
    ).toEqual(recipe);
  });

  test('fills defaults for optional fields', () => {
    expect(
      parseProposedRecipe({title: 'Soup', ingredients: [], instructions: []}),
    ).toEqual({
      title: 'Soup',
      description: null,
      servings: 1,
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
      imageUrl: null,
      sourceUrl: null,
      ingredients: [],
      instructions: [],
      tagIds: [],
    });
  });
});

describe('sortedPreviewIngredients', () => {
  test('sorts ingredients by sortOrder', () => {
    const input: RecipeVersionInput = {
      title: 'Pasta',
      description: null,
      servings: 1,
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
      imageUrl: null,
      sourceUrl: null,
      ingredients: [
        {
          sortOrder: 2,
          name: 'b',
          quantity: null,
          unit: null,
          notes: null,
          isOptional: false,
        },
        {
          sortOrder: 0,
          name: 'a',
          quantity: null,
          unit: null,
          notes: null,
          isOptional: false,
        },
      ],
      instructions: [],
      tagIds: [],
    };
    expect(
      sortedPreviewIngredients(input).map(ingredient => ingredient.name),
    ).toEqual(['a', 'b']);
  });
});

describe('sortedPreviewInstructions', () => {
  test('sorts instructions by stepNumber', () => {
    const input: RecipeVersionInput = {
      title: 'Pasta',
      description: null,
      servings: 1,
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
      imageUrl: null,
      sourceUrl: null,
      ingredients: [],
      instructions: [
        {stepNumber: 2, body: 'Serve'},
        {stepNumber: 1, body: 'Cook'},
      ],
      tagIds: [],
    };
    expect(sortedPreviewInstructions(input).map(step => step.body)).toEqual([
      'Cook',
      'Serve',
    ]);
  });
});

describe('recipePreviewViewData (#779 coverage)', () => {
  const input: RecipeVersionInput = {
    title: 'Pasta',
    description: 'Creamy pasta',
    servings: 4,
    prepTimeMin: 10,
    cookTimeMin: 20,
    totalTimeMin: null,
    imageUrl: null,
    sourceUrl: null,
    ingredients: [
      {
        sortOrder: 1,
        name: 'Parmesan',
        quantity: null,
        unit: null,
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 0,
        name: 'Pasta',
        quantity: 400,
        unit: 'g',
        notes: null,
        isOptional: false,
      },
    ],
    instructions: [
      {stepNumber: 2, body: 'Serve'},
      {stepNumber: 1, body: 'Cook the pasta'},
    ],
    tagIds: [],
  };

  test('builds the title, full meta line, and sorted lines', () => {
    expect(recipePreviewViewData(input)).toEqual({
      title: 'Pasta',
      metaLabel: 'Serves 4 · Prep 10 min · Cook 20 min',
      ingredients: ['400 g Pasta', 'Parmesan'],
      instructions: ['Cook the pasta', 'Serve'],
    });
  });

  test('omits prep and cook segments when the times are null', () => {
    expect(
      recipePreviewViewData({...input, prepTimeMin: null, cookTimeMin: null}),
    ).toEqual({
      title: 'Pasta',
      metaLabel: 'Serves 4',
      ingredients: ['400 g Pasta', 'Parmesan'],
      instructions: ['Cook the pasta', 'Serve'],
    });
  });

  test('shows total time only when prep and cook are absent (#899)', () => {
    expect(
      recipePreviewViewData({
        ...input,
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: 45,
      }).metaLabel,
    ).toBe('Serves 4 · Total 45 min');
    expect(
      recipePreviewViewData({...input, totalTimeMin: 45}).metaLabel,
    ).toBe('Serves 4 · Prep 10 min · Cook 20 min');
  });

  test('null ingredients and instructions preview as empty lists instead of throwing (#1098)', () => {
    expect(
      recipePreviewViewData({
        ...input,
        ingredients: null,
        instructions: null,
      } as unknown as RecipeVersionInput),
    ).toEqual({
      title: 'Pasta',
      metaLabel: 'Serves 4 · Prep 10 min · Cook 20 min',
      ingredients: [],
      instructions: [],
    });
  });

  test('a null instruction body previews as an empty line instead of throwing (#1098)', () => {
    expect(
      recipePreviewViewData({
        ...input,
        instructions: [{stepNumber: 1, body: null}],
      } as unknown as RecipeVersionInput).instructions,
    ).toEqual(['']);
  });

  test('includes only the recorded time segment', () => {
    expect(
      recipePreviewViewData({...input, prepTimeMin: null}).metaLabel,
    ).toBe('Serves 4 · Cook 20 min');
    expect(
      recipePreviewViewData({...input, cookTimeMin: null}).metaLabel,
    ).toBe('Serves 4 · Prep 10 min');
  });
});
