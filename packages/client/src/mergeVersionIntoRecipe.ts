import type {RecipeDetail, RecipeVersionDetail} from '@eciperay/types';

export const mergeVersionIntoRecipe = (
  recipe: RecipeDetail,
  version: RecipeVersionDetail,
): RecipeDetail => ({
  ...recipe,
  title: version.title,
  description: version.description,
  servings: version.servings,
  yieldText: version.yieldText ?? null,
  prepTimeMin: version.prepTimeMin,
  cookTimeMin: version.cookTimeMin,
  totalTimeMin: version.totalTimeMin,
  imageUrl: version.imageUrl,
  sourceUrl: version.sourceUrl,
  versionId: version.id,
  versionNumber: version.versionNumber,
  createdVia: version.createdVia,
  tips: version.tips,
  ingredients: version.ingredients,
  instructions: version.instructions,
  tags: version.tags,
});
