import {buildRecipeShareUrl} from '@eciperay/client';
import type {RecipeDetail} from '@eciperay/types';

export type ShareRecipeResult = 'shared' | 'copied';

type ShareRecipeOptions = {shareToken?: string};

/**
 * The fields sharing actually reads: the permalink builder's input
 * plus the title for the share payload. The public detail payload
 * (PublicRecipeDetail — a RecipeDetail without the owner id) is
 * shareable too, which the recipe detail slim bar's share action
 * relies on for signed-out viewers (#818).
 */
export type ShareableRecipe = Pick<
  RecipeDetail,
  'id' | 'slug' | 'title' | 'visibility'
>;

export const shareRecipe = async (
  recipe: ShareableRecipe,
  options: ShareRecipeOptions = {},
): Promise<ShareRecipeResult> => {
  // Share a link, never the recipe text (#534): the payload is the title
  // plus the Eciperay permalink (carrying the share token when supplied).
  const url = buildRecipeShareUrl(
    window.location.origin,
    recipe,
    options.shareToken,
  );

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({title: recipe.title, url});
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
    }
  }

  await navigator.clipboard.writeText(url);
  return 'copied';
};
