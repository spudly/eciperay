import type {RecipeDetail, RecipeVersionDetail} from '@eciperay/types';

import type {RecipeFormInitial} from './recipeFormRows.js';

const mapIngredients = (
  ingredients: RecipeDetail['ingredients'],
): RecipeFormInitial['ingredients'] =>
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a freshly imported recipe's payload may omit or null these arrays, whatever the current type says; the import review must not throw on them (#1098)
  [...(ingredients ?? [])]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({id, sortOrder, kind, name, quantity, unit, notes, isOptional, componentRecipeId}) => ({
      key: id,
      // The persisted ID rides along (#643): instruction
      // ingredientReferences point at these IDs, and the server
      // preserves a supplied ID across a version rewrite so the
      // references never dangle.
      id,
      sortOrder,
      kind,
      name,
      quantity,
      unit,
      notes,
      isOptional,
      // #1063: a recipe row's component reference round-trips through
      // the form model so an unrelated edit never drops it. Only
      // present when the stored row carries the field, so pre-#1063
      // payloads keep their exact shape.
      ...(componentRecipeId === undefined ? {} : {componentRecipeId}),
    }));

const mapInstructions = (
  instructions: RecipeDetail['instructions'],
): RecipeFormInitial['instructions'] =>
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- same #1098 payload tolerance as mapIngredients above
  [...(instructions ?? [])]
    .sort((a, b) => a.stepNumber - b.stepNumber)
    .map(({id, stepNumber, kind, title, body, ingredientReferences}) => ({
      key: id,
      stepNumber,
      kind,
      title,
      body,
      // Stored ingredient links (#643) enter the form so the editor
      // can show and correct them; dropping them here would erase
      // every link on the next save.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- stored payloads from before #643 may omit the field, whatever the current type says
      ingredientReferences: [...(ingredientReferences ?? [])],
    }));

const mapContentToFormInitial = (detail: {
  title: string;
  description: string | null;
  servings: number;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  totalTimeMin: number | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  tips?: string[];
  ingredients: RecipeDetail['ingredients'];
  instructions: RecipeDetail['instructions'];
  tags: RecipeDetail['tags'];
}): RecipeFormInitial => ({
  title: detail.title,
  description: detail.description,
  servings: detail.servings,
  prepTimeMin: detail.prepTimeMin,
  cookTimeMin: detail.cookTimeMin,
  totalTimeMin: detail.totalTimeMin,
  imageUrl: detail.imageUrl,
  sourceUrl: detail.sourceUrl,
  tips: [...(detail.tips ?? [])],
  ingredients: mapIngredients(detail.ingredients),
  instructions: mapInstructions(detail.instructions),
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- same #1098 payload tolerance as above
  tagIds: (detail.tags ?? []).map(tag => tag.id),
});

export const recipeDetailToInput = (detail: RecipeDetail): RecipeFormInitial =>
  mapContentToFormInitial(detail);

export const recipeVersionDetailToInput = (
  detail: RecipeVersionDetail,
): RecipeFormInitial => mapContentToFormInitial(detail);
