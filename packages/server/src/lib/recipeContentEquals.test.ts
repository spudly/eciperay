import type {IngredientInput} from '@eciperay/types';

import {makeRecipeInput} from '../test/fixtures/recipe.js';
import {makeIngredient} from '../test/fixtures/ingredient.js';
import {makeInstruction} from '../test/fixtures/instruction.js';

import {recipeContentUnchanged} from './recipeContentEquals.js';

describe('recipeContentUnchanged', () => {
  test('detects ingredient and instruction changes', () => {
    const version = {
      ingredients: [makeIngredient()],
      instructions: [makeInstruction()],
      tips: [],
    };
    expect(recipeContentUnchanged(version, makeRecipeInput())).toBe(true);
    expect(
      recipeContentUnchanged(version, {
        ...makeRecipeInput(),
        ingredients: [
          {
            sortOrder: 0,
            name: 'Sugar',
            quantity: 1,
            unit: 'cup',
            notes: null,
            isOptional: false,
          },
        ],
      }),
    ).toBe(false);
  });

  test('treats nullish ingredient fields as equivalent', () => {
    const version = {
      ingredients: [
        {...makeIngredient(), quantity: null, notes: null, isOptional: false},
      ],
      instructions: [makeInstruction()],
      tips: [],
    };
    expect(
      recipeContentUnchanged(version, {
        ...makeRecipeInput(),
        ingredients: [
          {
            sortOrder: 0,
            name: 'Flour',
            quantity: undefined,
            unit: 'cups',
            notes: undefined,
            isOptional: false,
          },
        ] as unknown as IngredientInput[],
      }),
    ).toBe(true);
  });

  test('treats tips as content (#1106)', () => {
    const version = {
      ingredients: [makeIngredient()],
      instructions: [makeInstruction()],
      tips: ['Rest the dough'],
    };
    expect(
      recipeContentUnchanged(version, {
        ...makeRecipeInput(),
        tips: ['Rest the dough'],
      }),
    ).toBe(true);
    expect(
      recipeContentUnchanged(version, {
        ...makeRecipeInput(),
        tips: ['Chill overnight'],
      }),
    ).toBe(false);
    // An omitted tips list leaves the stored tips unchanged.
    expect(recipeContentUnchanged(version, makeRecipeInput())).toBe(true);
    // Normalization: surrounding whitespace and blank entries are
    // not a change.
    expect(
      recipeContentUnchanged(version, {
        ...makeRecipeInput(),
        tips: ['  Rest the dough  ', ''],
      }),
    ).toBe(true);
  });

  test('treats null and undefined unit as equivalent', () => {
    const version = {
      ingredients: [{...makeIngredient(), unit: null}],
      instructions: [makeInstruction()],
      tips: [],
    };
    expect(
      recipeContentUnchanged(version, {
        ...makeRecipeInput(),
        ingredients: [
          {
            sortOrder: 0,
            name: 'Flour',
            quantity: 2,
            unit: undefined,
            notes: null,
            isOptional: false,
          },
        ] as unknown as IngredientInput[],
      }),
    ).toBe(true);
  });
});
