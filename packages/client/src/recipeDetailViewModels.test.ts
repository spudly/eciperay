import type {Ingredient, Instruction} from '@eciperay/types';

import {
  toRecipeDetailIngredients,
  toRecipeDetailInstructions,
} from './recipeDetailViewModels.js';

const instruction = (overrides: Partial<Instruction>): Instruction => ({
  id: 's-1',
  recipeVersionId: 'v-1',
  stepNumber: 1,
  kind: 'step',
  body: 'Mix',
  title: null,
  estimatedDurationMin: null,
  ingredientReferences: [],
  ...overrides,
});

const ingredient = (overrides: Partial<Ingredient>): Ingredient => ({
  id: 'i-1',
  recipeVersionId: 'v-1',
  sortOrder: 0,
  kind: 'ingredient',
  name: 'Flour',
  quantity: 2,
  unit: 'cups',
  notes: null,
  isOptional: false,
  ...overrides,
});

describe('toRecipeDetailInstructions (#896 tranche 3)', () => {
  test('carries heading rows and step titles into the detail view-models', () => {
    const rows = toRecipeDetailInstructions([
      instruction({id: 's-1', stepNumber: 1, kind: 'heading', body: 'Crust'}),
      instruction({
        id: 's-2',
        stepNumber: 2,
        body: 'Mix the dough',
        title: 'Make the dough',
      }),
      instruction({id: 's-3', stepNumber: 3, body: 'Bake'}),
    ]);
    expect(rows).toEqual([
      {id: 's-1', stepNumber: 1, body: 'Crust', kind: 'heading', title: null},
      {
        id: 's-2',
        stepNumber: 2,
        body: 'Mix the dough',
        kind: 'step',
        title: 'Make the dough',
      },
      {id: 's-3', stepNumber: 3, body: 'Bake', kind: 'step', title: null},
    ]);
  });
});

describe('toRecipeDetailIngredients (#896 tranche 3)', () => {
  test('heading rows cross as unscaled group labels, never missing or optional', () => {
    const rows = toRecipeDetailIngredients(
      [
        ingredient({id: 'i-1', sortOrder: 0}),
        ingredient({
          id: 'i-2',
          sortOrder: 1,
          kind: 'heading',
          name: 'For the sauce',
          quantity: null,
          unit: null,
          isOptional: true,
        }),
        ingredient({
          id: 'i-3',
          sortOrder: 2,
          name: 'Tomatoes',
          quantity: 1,
          unit: null,
        }),
      ],
      [],
      2,
      new Set(['i-2', 'i-3']),
    );
    expect(rows).toEqual([
      {
        id: 'i-1',
        label: '4 cups Flour',
        kind: 'ingredient',
        isOptional: false,
        isMissing: false,
      },
      {
        id: 'i-2',
        label: 'For the sauce',
        kind: 'heading',
        isOptional: false,
        isMissing: false,
      },
      {
        id: 'i-3',
        label: '2 Tomatoes',
        kind: 'ingredient',
        isOptional: false,
        isMissing: true,
      },
    ]);
  });

  test('component recipe rows cross with the servings-anchored line (#1063 tranche 2)', () => {
    const rows = toRecipeDetailIngredients(
      [
        ingredient({
          id: 'i-r',
          kind: 'recipe',
          name: 'Ranch dressing',
          quantity: 1,
          unit: 'batch',
          componentRecipeId: 'dressing-1',
        }),
      ],
      [],
      1,
      new Set(),
    );
    expect(rows).toEqual([
      {
        id: 'i-r',
        label: '1 serving Ranch dressing',
        kind: 'recipe',
        isOptional: false,
        isMissing: false,
        componentRecipeId: 'dressing-1',
        componentHref: '/recipes/dressing-1',
      },
    ]);
  });

  test('a deleted component crosses with the unavailable label and no href (#1063 tranche 2)', () => {
    const rows = toRecipeDetailIngredients(
      [
        ingredient({
          id: 'i-r',
          kind: 'recipe',
          name: 'Yogurt Ranch Dressing',
          quantity: 2,
          unit: null,
          componentRecipeId: null,
        }),
      ],
      [],
      1,
      new Set(['i-r']),
    );
    expect(rows[0]?.label).toBe('Yogurt Ranch Dressing (recipe unavailable)');
    expect(rows[0]?.componentHref).toBeUndefined();
    expect(rows[0]?.componentRecipeId).toBeUndefined();
    expect(rows[0]?.kind).toBe('recipe');
    expect(rows[0]?.isMissing).toBe(false);
  });
});
