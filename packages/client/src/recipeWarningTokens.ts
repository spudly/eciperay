/** Preparation words: how an ingredient is prepared, not what it is. */
const PREPARATION_WORDS = new Set([
  'beaten',
  'chopped',
  'coarsely',
  'crushed',
  'cubed',
  'diced',
  'divided',
  'finely',
  'fresh',
  'freshly',
  'grated',
  'halved',
  'julienned',
  'melted',
  'minced',
  'peeled',
  'quartered',
  'roughly',
  'shredded',
  'sliced',
  'softened',
  'thinly',
  'torn',
  'trimmed',
  'washed',
]);

/** Color/variety qualifiers: a variant of an ingredient, not a different one. */
const QUALIFIER_WORDS = new Set([
  'black',
  'brown',
  'golden',
  'green',
  'orange',
  'purple',
  'red',
  'salted',
  'unsalted',
  'white',
  'yellow',
]);

export const normalizeText = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s]/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();

export const tokenize = (text: string): string[] => {
  const normalized = normalizeText(text);
  return normalized === '' ? [] : normalized.split(' ');
};

/** Singular form of a token, for plural-tolerant comparison. */
export const singularize = (token: string): string => {
  if (
    token.endsWith('oes') ||
    token.endsWith('ches') ||
    token.endsWith('shes')
  ) {
    return token.slice(0, -2);
  }
  if (token.endsWith('ies') && token.length > 3) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 1) {
    return token.slice(0, -1);
  }
  return token;
};

const tokenForms = (token: string): Set<string> =>
  new Set([token, singularize(token)]);

/** Significant tokens of an ingredient name: preparation and qualifier words removed. */
export const ingredientNameTokens = (name: string): string[] => {
  const tokens = tokenize(name).filter(
    token => !PREPARATION_WORDS.has(token) && !QUALIFIER_WORDS.has(token),
  );
  return tokens.length > 0 ? tokens : tokenize(name);
};

export const formsOf = (tokens: string[]): Set<string> => {
  const forms = new Set<string>();
  for (const token of tokens) {
    for (const form of tokenForms(token)) forms.add(form);
  }
  return forms;
};

const tokenMatches = (stepToken: string, termToken: string): boolean =>
  stepToken === termToken || singularize(stepToken) === singularize(termToken);

/** Start indexes where the entry's tokens occur consecutively in the step. */
export const occurrenceStarts = (
  stepTokens: string[],
  entryTokens: string[],
): number[] => {
  const starts: number[] = [];
  for (let i = 0; i + entryTokens.length <= stepTokens.length; i++) {
    if (
      entryTokens.every((termToken, offset) =>
        /* c8 ignore next -- the loop bound keeps i + offset in range; the ?? '' fallback is defensive only */
        tokenMatches(stepTokens[i + offset] ?? '', termToken),
      )
    ) {
      starts.push(i);
    }
  }
  return starts;
};

/** True when a single-token term's token was already warned as part of a phrase this step. */
export const isPhraseSuppressed = (
  tokens: string[],
  warnedPhraseTokens: Set<string>,
): boolean =>
  tokens.length === 1 && tokens.some(token => warnedPhraseTokens.has(token));

export const allTokensPresent = (tokens: string[], present: Set<string>): boolean =>
  tokens.length > 0 &&
  tokens.every(token => [...tokenForms(token)].some(form => present.has(form)));

/**
 * Common ingredient names for the missing-ingredient check, as
 * display name → significant tokens. Deliberately concrete foods and
 * pantry staples only: generic words ("sauce", "mixture", "dough")
 * would false-positive on ordinary instruction prose.
 */
