import type {RecipeImport, RecipeInput} from '@eciperay/types';

import {applyGarnishDefaultQuantity} from './nutrition/garnishDefaults.js';

export class RecipeImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecipeImportError';
  }
}

export type RecipeImportOptions = {
  sourceUrl?: string | null;
  imageUrl?: string | null;
  tagIds?: string[];
};

export const recipeImportToInput = (
  recipe: RecipeImport,
  {sourceUrl, imageUrl, tagIds}: RecipeImportOptions = {},
): RecipeInput => {
  if (recipe.servings === null) {
    throw new RecipeImportError('servings is required');
  }
  return {
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    yieldText: recipe.yieldText ?? null,
    prepTimeMin: recipe.prepTimeMin,
    cookTimeMin: recipe.cookTimeMin,
    totalTimeMin: recipe.totalTimeMin ?? null,
    imageUrl: imageUrl ?? null,
    sourceUrl: recipe.sourceUrl ?? sourceUrl ?? null,
    // #1384: quantity-less garnish lines get their marked standard
    // default here, at import, so they are counted from the start;
    // the same helper runs again at nutrition-refresh time for
    // recipes imported before the default existed.
    ingredients: [...recipe.ingredients]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((ing, index) => ({
        ...applyGarnishDefaultQuantity(ing),
        sortOrder: index,
      })),
    instructions: [...recipe.instructions]
      .sort((a, b) => a.stepNumber - b.stepNumber)
      .map((ins, index) => ({...ins, stepNumber: index + 1})),
    tagIds: tagIds ?? [],
  };
};
