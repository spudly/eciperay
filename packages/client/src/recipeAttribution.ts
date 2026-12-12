import type {RecipeProvenance} from '@eciperay/types';
import type {RecipeDetailPageAttribution} from '@spudly/ui';

const importUrlAttribution = (
  detailValue: string | null | undefined,
  authorValue?: string | null,
): RecipeDetailPageAttribution | undefined => {
  const detail = detailValue?.trim();
  if (!detail) {
    return undefined;
  }
  let parsed: URL;
  try {
    parsed = new URL(detail);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return undefined;
  }
  // The provenance record stores only the source URL, so the
  // source name the plan calls for is the URL's host (sans the
  // conventional www. prefix).
  const sourceName = parsed.hostname.replace(/^www\./, '');
  if (!sourceName) {
    return undefined;
  }
  // #900: when the import captured the source author's name, credit
  // them alongside the source link ("Recipe from juliasalbum.com
  // by Julia").
  const author = authorValue?.trim();
  return {
    label: author
      ? `Recipe from ${sourceName} by ${author}`
      : `Recipe from ${sourceName}`,
    href: detail,
  };
};

const identifiedSourceAttribution = (
  detailValue: string | null | undefined,
): RecipeDetailPageAttribution | undefined => {
  const detail = detailValue?.trim();
  if (!detail) {
    return undefined;
  }
  return {label: `From ${detail}`};
};

/**
 * Recipe detail attribution line (#609, DS #945): maps provenance to the
 * DS `attribution` prop (linked source name when `href` is present, plain
 * text otherwise). Displays only for imported recipes: source name plus
 * link for URL imports, recorded text for cookbook-photo/other imports.
 * Original, AI, text/bulk, shared-clone, missing-provenance, and
 * unusable-detail cases return undefined (no line renders).
 */
/**
 * The author name a byline may credit for a recipe (#1132, Stephen's
 * 2026-12-12 rule): the importer/owner is NEVER credited unless the
 * recipe's provenance is `original`. An imported recipe (import_url /
 * import_text / AI / cookbook / any other non-original source) credits
 * the provenance author captured at import when one is recorded, and
 * otherwise gets NO byline (null). A recipe with no provenance record
 * (legacy rows) or `original` provenance credits the owner's display
 * name — the server already gates that name on the owner's
 * show-author-on-public-recipes preference. Every surface that renders
 * a "By {name}" byline or a schema.org author (list/feed tiles, the
 * swipe deck, the landing rail, JSON-LD) resolves the name through
 * here so the rule cannot drift between hosts.
 */
export const resolveRecipeBylineAuthor = (recipe: {
  authorDisplayName?: string | null;
  provenance?: RecipeProvenance | null;
}): string | null => {
  if (recipe.provenance && recipe.provenance.source !== 'original') {
    const author = recipe.provenance.author?.trim();
    return author ? author : null;
  }
  const ownerName = recipe.authorDisplayName?.trim();
  return ownerName ? ownerName : null;
};

export const recipeAttribution = (
  provenance: RecipeProvenance | null | undefined,
): RecipeDetailPageAttribution | undefined => {
  if (!provenance) {
    return undefined;
  }
  if (provenance.source === 'import_url') {
    return importUrlAttribution(provenance.detail, provenance.author);
  }
  if (
    provenance.source === 'import_cookbook_photo' ||
    provenance.source === 'other'
  ) {
    return identifiedSourceAttribution(provenance.detail);
  }
  return undefined;
};
