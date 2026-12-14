import type {RecipeProvenance} from '@eciperay/types';

import type {RecipeDetailPageAttribution} from './RecipeDetailPage.js';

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
// resolveRecipeBylineAuthor (#1132) lives in the UI-free leaf module
// recipeBylineAuthor.ts so the server can import it without pulling
// this module's `@spudly/ui` type graph into its typecheck program
// (see that file); it is re-exported here so existing imports from
// './recipeAttribution.js' keep working.
export {resolveRecipeBylineAuthor} from './recipeBylineAuthor.js';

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
