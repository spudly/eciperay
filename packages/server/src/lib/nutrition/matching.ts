/**
 * Ingredient-name normalization and candidate scoring for the #1051
 * lookup chain. The normalized name is the `ingredient_nutrition`
 * cache key (migration 039), so the matcher and the cache agree on
 * what "the same ingredient" means: lowercased, parenthetical
 * qualifiers and punctuation stripped, whitespace collapsed.
 */

export const normalizeIngredientName = (name: string): string =>
  name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/* c8 ignore next 2 -- scoreNameMatch, the only caller, returns early for empty names, so tokensOf never sees an empty string */
const tokensOf = (normalized: string): string[] =>
  normalized.length === 0 ? [] : normalized.split(' ');

/**
 * Score a source entry's name against the queried ingredient name:
 * the fraction of query tokens present in the candidate name, with an
 * exact normalized-name match scoring 1. Token overlap only — dataset
 * preference is applied separately by the USDA ranking, never here.
 */
export const scoreNameMatch = (
  queryName: string,
  candidateName: string,
): number => {
  const query = normalizeIngredientName(queryName);
  const candidate = normalizeIngredientName(candidateName);
  if (query.length === 0 || candidate.length === 0) {
    return 0;
  }
  if (query === candidate) {
    return 1;
  }
  const candidateTokens = new Set(tokensOf(candidate));
  const queryTokens = tokensOf(query);
  const hits = queryTokens.filter(token => candidateTokens.has(token)).length;
  return hits / queryTokens.length;
};

/**
 * A candidate at or above this score is accepted automatically
 * (`match_status = 'auto'`). Below it the candidate is retained only
 * as an unconfirmed possibility for the later DQ confirmation tranche
 * — an unconfirmed match is never presented as real data (approved
 * plan, open question 3a).
 */
export const AUTO_ACCEPT_THRESHOLD = 0.6;
