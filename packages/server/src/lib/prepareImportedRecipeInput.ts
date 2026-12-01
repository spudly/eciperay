import type {RecipeImport, RecipeInput} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {anthropic as defaultAnthropic} from './anthropic.js';
import {
  recipeImportToInput,
  type RecipeImportOptions,
} from './recipeImportToInput.js';
import {cleanImportedRecipeDescription} from './rewriteImportedDescription.js';
import {selectTagIdsForRecipe} from './selectTagsForRecipe.js';
import {listTagOptionsForUser} from './tagQueries.js';

type QueryFn = typeof defaultQuery;
type AnthropicClient = typeof defaultAnthropic;

type PrepareImportedRecipeInputParams = {
  recipe: RecipeImport;
  userId: string;
  queryFn: QueryFn;
  options?: RecipeImportOptions;
  client?: AnthropicClient;
  signal?: AbortSignal;
  /**
   * Import paths only (#609 tranche 2): run the description cleanup
   * pass so narrative prose from the source is rewritten (or dropped)
   * before it can be saved. Non-import callers (AI tweak paths, whose
   * descriptions are the user's own) leave this off.
   */
  cleanDescription?: boolean;
};

export const prepareImportedRecipeInput = async ({
  recipe,
  userId,
  queryFn,
  options = {},
  client = defaultAnthropic,
  signal,
  cleanDescription = false,
}: PrepareImportedRecipeInputParams): Promise<RecipeInput> => {
  // Clean before tag selection so tags are derived from the saved
  // (rewritten) description, not from source prose.
  const cleanedRecipe = cleanDescription
    ? await cleanImportedRecipeDescription(recipe, client, signal)
    : recipe;
  const availableTags = await listTagOptionsForUser(userId, queryFn);
  // The tag-options query cannot be cancelled, so it may resolve after
  // the caller's stage deadline: check the signal before tag selection
  // can start its Anthropic request (selectTagIdsForRecipe checks it
  // again immediately before the request).
  signal?.throwIfAborted();
  const tagIds = await selectTagIdsForRecipe(
    cleanedRecipe,
    availableTags,
    client,
    signal,
  );
  return recipeImportToInput(cleanedRecipe, {...options, tagIds});
};
