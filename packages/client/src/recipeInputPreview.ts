import type {RecipeVersionInput} from '@eciperay/types';

import {formatScaledIngredientLine} from './recipeScaling.js';

const isProposedRecipeRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasRequiredRecipeFields = (candidate: Record<string, unknown>): boolean =>
  typeof candidate['title'] === 'string' &&
  Array.isArray(candidate['ingredients']) &&
  Array.isArray(candidate['instructions']);

const recipeInputFromCandidate = (
  candidate: Record<string, unknown>,
): RecipeVersionInput => ({
  title: candidate['title'] as string,
  description: (candidate['description'] as string | null | undefined) ?? null,
  servings:
    typeof candidate['servings'] === 'number' ? candidate['servings'] : 1,
  prepTimeMin: (candidate['prepTimeMin'] as number | null | undefined) ?? null,
  cookTimeMin: (candidate['cookTimeMin'] as number | null | undefined) ?? null,
  totalTimeMin: (candidate['totalTimeMin'] as number | null | undefined) ?? null,
  imageUrl: (candidate['imageUrl'] as string | null | undefined) ?? null,
  sourceUrl: (candidate['sourceUrl'] as string | null | undefined) ?? null,
  ingredients: candidate['ingredients'] as RecipeVersionInput['ingredients'],
  instructions: candidate['instructions'] as RecipeVersionInput['instructions'],
  tagIds: Array.isArray(candidate['tagIds'])
    ? (candidate['tagIds'] as string[])
    : [],
});

export const parseProposedRecipe = (
  value?: Record<string, unknown> | null,
): RecipeVersionInput | null => {
  if (!isProposedRecipeRecord(value)) {
    return null;
  }
  if (!hasRequiredRecipeFields(value)) {
    return null;
  }
  return recipeInputFromCandidate(value);
};

export const sortedPreviewIngredients = (input: RecipeVersionInput) =>
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a freshly imported recipe's payload may omit or null these arrays, whatever the current type says; the import review must not throw on them (#1098)
  [...(input.ingredients ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);

export const sortedPreviewInstructions = (input: RecipeVersionInput) =>
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- same #1098 payload tolerance as above
  [...(input.instructions ?? [])].sort((a, b) => a.stepNumber - b.stepNumber);

export type RecipePreviewViewData = {
  title: string;
  metaLabel?: string;
  ingredients?: string[];
  instructions?: string[];
};

/**
 * The DS 14 RecipePreviewView data (#684 contract): the parsed recipe as plain
 * data — title, one app-formatted meta line, the scaled ingredient lines, and
 * the instruction lines — replacing the hosts' rendered RecipeInputPreview
 * element. The meta line mirrors that component's line ("Serves 4 · Prep 10 min
 * · Cook 20 min").
 */
export const recipePreviewViewData = (
  input: RecipeVersionInput,
): RecipePreviewViewData => {
  const metaParts = [`Serves ${input.servings}`];
  if (input.prepTimeMin !== null && input.prepTimeMin !== undefined) {
    metaParts.push(`Prep ${input.prepTimeMin} min`);
  }
  if (input.cookTimeMin !== null && input.cookTimeMin !== undefined) {
    metaParts.push(`Cook ${input.cookTimeMin} min`);
  }
  if (
    (input.prepTimeMin === null || input.prepTimeMin === undefined) &&
    (input.cookTimeMin === null || input.cookTimeMin === undefined) &&
    input.totalTimeMin !== null &&
    input.totalTimeMin !== undefined
  ) {
    metaParts.push(`Total ${input.totalTimeMin} min`);
  }
  return {
    title: input.title,
    metaLabel: metaParts.join(' · '),
    ingredients: sortedPreviewIngredients(input).map(ingredient =>
      formatScaledIngredientLine(ingredient, 1),
    ),
    instructions: sortedPreviewInstructions(input).map(
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- an imported step's body may be null in the stored payload (#1098)
      step => step.body ?? '',
    ),
  };
};
