import type {RecipeProvenance} from '@eciperay/types';

/**
 * The author name a byline may credit (#1132): never the importer
 * unless provenance is `original` — an imported recipe credits
 * its recorded provenance author, else no byline (null); a recipe
 * with no/original provenance credits the owner's display name.
 * Every byline surface resolves through here. Keep this UI-free
 * leaf free of `@spudly/ui` imports: the server imports it, and
 * those types break the server typecheck (#995 hazard).
 */
export const resolveRecipeBylineAuthor = (recipe: {
  authorDisplayName?: string | null;
  provenance?: RecipeProvenance | null;
}): string | null => {
  if (recipe.provenance && recipe.provenance.source !== 'original') {
    const author = recipe.provenance.author?.trim();
    return author !== undefined && author !== '' ? author : null;
  }
  const ownerName = recipe.authorDisplayName?.trim();
  return ownerName !== undefined && ownerName !== '' ? ownerName : null;
};
