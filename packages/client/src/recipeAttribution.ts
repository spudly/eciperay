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
 * The recipe detail overview's attribution line (#609 attribution
 * tranche, DS #945): maps a recipe's provenance record to the
 * @spudly/ui `attribution` data prop. The DS owns the rendering (a
 * linked source name when `href` is present, plain muted text
 * otherwise); this host-side mapping owns only which provenance
 * records produce a line and what it says, per the approved #609
 * plan: attribution displays for imported recipes — the source name
 * plus a link to the original for URL imports, and the recorded
 * identification text for cookbook-photo and other identified-source
 * imports. Original, AI-generated, text/bulk (which record no
 * detail), and shared-clone recipes carry no attribution, as do
 * recipes with no provenance record (legacy rows the backfill could
 * not classify) or an import whose detail is missing/unusable —
 * every such case returns undefined and the hosts omit the prop, so
 * no attribution line renders.
 */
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
