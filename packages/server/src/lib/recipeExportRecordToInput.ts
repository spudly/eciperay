import type {RecipeExportRecord, RecipeInput} from '@eciperay/types';

export const recipeExportRecordToInput = (
  record: RecipeExportRecord,
  tagIds: string[],
): RecipeInput => ({
  title: record.title,
  description: record.description,
  servings: record.servings,
  yieldText: record.yieldText ?? null,
  prepTimeMin: record.prepTimeMin,
  cookTimeMin: record.cookTimeMin,
  totalTimeMin: record.totalTimeMin ?? null,
  sourceUrl: record.sourceUrl,
  tips: record.tips,
  ingredients: record.ingredients,
  instructions: record.instructions,
  tagIds,
});
