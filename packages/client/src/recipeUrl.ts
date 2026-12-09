/**
 * Shared slug/canonical-URL helper for app recipe URLs (#419). The
 * canonical URL is `/recipes/:id/:slug`; the ID is the only lookup key.
 * Slug source: stored `slug` verbatim, else `slugifyRecipeTitle(title)`,
 * else no slug (bare `/recipes/:id`). A slug equal to a reserved action
 * segment (cook/edit/tweak-ai) gets `-recipe` appended so it cannot open
 * the action screen; the public `/recipe/:id/:slug` URL is unaffected.
 */

/**
 * Title → slug, with exactly the server's semantics
 * (packages/server/src/lib/slugifyRecipeTitle): lowercase, strip accents and
 * punctuation, collapse whitespace/hyphen runs, and fall back to `recipe` when
 * nothing slug-able remains.
 */
export const slugifyRecipeTitle = (title: string): string => {
  const slug = title
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replaceAll(/[\u0300-\u036F]/g, '')
    .replaceAll(/[^a-z0-9\s-]/g, '')
    .replaceAll(/\s+/g, '-')
    .replaceAll(/-+/g, '-')
    .replaceAll(/^-|-$/g, '');

  if (slug.length > 0) {
    return slug;
  }

  return 'recipe';
};

/** What a caller knows about a recipe when building its app URL. */
export type RecipeUrlSource = {
  id: string;
  slug?: string | null;
  title?: string | null;
};

/** Final segments claimed by action subroutes under `/recipes/:id/`. */
const RESERVED_RECIPE_SLUGS = new Set(['cook', 'edit', 'tweak-ai']);

const disambiguateReservedSlug = (slug: string): string =>
  RESERVED_RECIPE_SLUGS.has(slug) ? `${slug}-recipe` : slug;

/**
 * The canonical slug for a recipe, or null when neither a stored slug nor a
 * title is known (the bare-ID fallback in buildRecipePath). A slug that
 * collides with an action subroute is returned in its disambiguated `-recipe`
 * form (see the header's reserved-segments note).
 */
export const recipeSlugFor = (source: RecipeUrlSource): string | null => {
  const stored = source.slug?.trim();
  if (stored) {
    return disambiguateReservedSlug(stored);
  }
  if (source.title) {
    return disambiguateReservedSlug(slugifyRecipeTitle(source.title));
  }
  return null;
};

/**
 * The canonical app path for a recipe: `/recipes/:id/:slug`, or the bare
 * `/recipes/:id` when no slug can be derived (see the header).
 */
export const buildRecipePath = (source: RecipeUrlSource): string => {
  const slug = recipeSlugFor(source);
  const idSegment = encodeURIComponent(source.id);
  return slug
    ? `/recipes/${idSegment}/${encodeURIComponent(slug)}`
    : `/recipes/${idSegment}`;
};

/** The absolute canonical app URL for a recipe, from a site base URL. */
export const buildRecipeCanonicalUrl = (
  baseUrl: string,
  source: RecipeUrlSource,
): string => new URL(buildRecipePath(source), baseUrl).toString();
