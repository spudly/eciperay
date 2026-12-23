import type {RecipeImport, RecipeInput} from '@eciperay/types';

import {query as defaultQuery} from '../db/query.js';

import {anthropic as defaultAnthropic} from './anthropic.js';
import {
  recipeImportToInput,
  type RecipeImportOptions,
} from './recipeImportToInput.js';
import {
  findDroppedSourceTagNames,
  resolveSourceTagIds,
} from './resolveSourceTagIds.js';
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
  /**
   * Receives the source-declared tag names that matched no existing tag.
   * The recipe id a drop should be logged against only exists after the
   * caller saves, so the caller collects the names here and logs them
   * once the save returns an id.
   */
  onDroppedSourceTagNames?: (names: string[]) => void;
};

export const prepareImportedRecipeInput = async ({
  recipe,
  userId,
  queryFn,
  options = {},
  client = defaultAnthropic,
  signal,
  cleanDescription = false,
  onDroppedSourceTagNames,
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
  const aiTagIds = await selectTagIdsForRecipe(
    cleanedRecipe,
    availableTags,
    client,
    signal,
  );
  // Source-declared names resolve deterministically and lead the union:
  // the source stated them outright, while the AI selection is an
  // inference that supplements rather than gates them.
  const sourceTagIds = resolveSourceTagIds(
    cleanedRecipe.sourceTagNames,
    availableTags,
  );
  const tagIds = [...new Set([...sourceTagIds, ...aiTagIds])];
  if (onDroppedSourceTagNames) {
    const dropped = findDroppedSourceTagNames(
      cleanedRecipe.sourceTagNames,
      availableTags,
    );
    if (dropped.length > 0) {
      onDroppedSourceTagNames(dropped);
    }
  }
  // #1384: a caller that has already loaded the DB reference-weight
  // store passes it through options and recipeImportToInput assigns
  // garnish defaults from it; this flow deliberately adds no query
  // of its own (request flows sequence their queries), and the
  // nutrition refresh after save loads the store itself and counts
  // any garnish line the import-time pass could not.
  return recipeImportToInput(cleanedRecipe, {...options, tagIds});
};
