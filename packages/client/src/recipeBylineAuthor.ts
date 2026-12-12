import type {RecipeProvenance} from '@eciperay/types';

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
 *
 * This resolver lives in its own UI-free leaf module — importing only
 * `@eciperay/types` — because the server imports it through the
 * `@eciperay/client/recipeBylineAuthor` subpath, and the server's
 * typecheck program cannot pull in `@spudly/ui`-typed modules: their
 * type graph brings react-native's global fetch declarations
 * (HeadersInit_ / Request) into the server's Node/undici program and
 * every fetch-typed server file fails typecheck (the #995 hazard,
 * first hit by the AppShellPage rewire). It previously lived in
 * recipeAttribution.ts, which imports a `@spudly/ui` type for the
 * detail-page attribution line; importing it from the server broke
 * the server typecheck on PR #1133 exactly that way. Keep this module
 * free of `@spudly/ui` imports.
 */
export const resolveRecipeBylineAuthor = (recipe: {
  authorDisplayName?: string | null;
  provenance?: RecipeProvenance | null;
}): string | null => {
  if (recipe.provenance && recipe.provenance.source !== 'original') {
    const author = recipe.provenance.author?.trim();
    return author || null;
  }
  const ownerName = recipe.authorDisplayName?.trim();
  return ownerName || null;
};
