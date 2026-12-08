import type {Recipe, RecipeDetail, RecipeInput} from '@eciperay/types';

import {makeIngredient, makeIngredientInput} from './ingredient.js';
import {makeInstruction, makeInstructionInput} from './instruction.js';
import {makeTag} from './tag.js';

export const makeRecipe = (overrides: Partial<Recipe> = {}): Recipe => ({
  id: 'recipe-uuid-1',
  userId: 'user-uuid-1',
  visibility: 'private',
  slug: 'test-recipe',
  contentRevision: 1,
  clonedFromRecipeId: null,
  starRating: null,
  versionId: 'version-uuid-1',
  versionNumber: 1,
  title: 'Test Recipe',
  description: 'A test recipe',
  servings: 4,
  yieldText: null,
  prepTimeMin: 15,
  cookTimeMin: 30,
  totalTimeMin: 45,
  imageUrl: null,
  sourceUrl: null,
  createdVia: 'manual',
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  satietyScore: null,
  nutritionStatus: null,
  calories: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  fiberG: null,
  ...overrides,
});

export const makeRecipeDetail = (
  overrides: Partial<RecipeDetail> = {},
): RecipeDetail => ({
  ...makeRecipe(),
  ingredients: [makeIngredient()],
  instructions: [makeInstruction()],
  tips: [],
  tags: [makeTag()],
  nutrition: null,
  communityRating: null,
  ...overrides,
});

export const makeRecipeInput = (
  overrides: Partial<RecipeInput> = {},
): RecipeInput => ({
  title: 'Test Recipe',
  description: 'A test recipe',
  servings: 4,
  yieldText: null,
  prepTimeMin: 15,
  cookTimeMin: 30,
  totalTimeMin: 45,
  imageUrl: null,
  sourceUrl: null,
  ingredients: [makeIngredientInput()],
  instructions: [makeInstructionInput()],
  tagIds: [],
  ...overrides,
});
