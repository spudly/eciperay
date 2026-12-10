import {
  collectiveEntries,
  lexiconEntries,
  lexiconTermCovered,
} from './recipeWarningLexicon.js';
import {
  allTokensPresent,
  formsOf,
  singularize,
  tokenize,
} from './recipeWarningTokens.js';

export type MissingIngredientWarning = {
  kind: 'missing-ingredient';
  /** The mentioned ingredient's lexicon display name. */
  ingredientName: string;
  /** 1-based step number of the first step mentioning it. */
  stepNumber: number;
};

type StepLike = {body: string; stepNumber: number};

/**
 * Noun/verb collisions (#1038): some lexicon terms double as cooking
 * verbs — "cream together the butter and sugar", "flour the surface",
 * "butter the pan", "sugar the rim". A verb use is not an ingredient
 * mention. Audit note: "oil the pan" / "salt the water" cannot flag
 * today — neither is a single-token lexicon entry (oils are
 * multi-token: "olive oil", …) — and this check keeps them safe if a
 * single-token entry is ever added.
 */
const VERB_OBJECT_STARTERS = new Set([
  'a',
  'an',
  'its',
  'my',
  'that',
  'the',
  'this',
  'your',
]);

// Followers that keep a step-opening term a noun, not an imperative
// verb: auxiliaries and prepositions ("Butter in the pan melts").
const IMPERATIVE_FOLLOW_EXCLUSIONS = new Set([
  'and',
  'are',
  'as',
  'at',
  'be',
  'been',
  'by',
  'can',
  'could',
  'for',
  'from',
  'had',
  'has',
  'have',
  'in',
  'into',
  'is',
  'must',
  'of',
  'on',
  'or',
  'over',
  'should',
  'to',
  'under',
  'was',
  'were',
  'will',
  'with',
  'without',
  'would',
]);

const singleTokenLexiconTokens = new Set(
  lexiconEntries
    .filter(entry => entry.tokens.length === 1)
    .flatMap(entry => entry.tokens),
);

const tokenMatches = (stepToken: string, termToken: string): boolean =>
  stepToken === termToken || singularize(stepToken) === singularize(termToken);

/** Start indexes where the entry's tokens occur consecutively in the step. */
const occurrenceStarts = (stepTokens: string[], entryTokens: string[]): number[] => {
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

const isVerbUseAt = (stepTokens: string[], start: number): boolean => {
  const next = stepTokens[start + 1];
  if (next === undefined) return false;
  if (next === 'together' || VERB_OBJECT_STARTERS.has(next)) return true;
  if (next === 'and') {
    // Coordinated verbs sharing one object: "butter and flour the pan".
    const coordinated = stepTokens[start + 2];
    const afterCoordinated = stepTokens[start + 3];
    return (
      coordinated !== undefined &&
      singleTokenLexiconTokens.has(coordinated) &&
      afterCoordinated !== undefined &&
      (afterCoordinated === 'together' ||
        VERB_OBJECT_STARTERS.has(afterCoordinated))
    );
  }
  // Direct object named without an article: "cream butter and sugar".
  if (singleTokenLexiconTokens.has(next)) return true;
  // Imperative at the very start of a step: "Flour surface well".
  return start === 0 && !IMPERATIVE_FOLLOW_EXCLUSIONS.has(next);
};

/**
 * True when the entry occurs in the step and every occurrence is a
 * verb use (#1038). False when there is no consecutive occurrence.
 */
const allOccurrencesAreVerbUses = (
  stepTokens: string[],
  entryTokens: string[],
): boolean => {
  const starts = occurrenceStarts(stepTokens, entryTokens);
  return (
    starts.length > 0 && starts.every(start => isVerbUseAt(stepTokens, start))
  );
};

/**
 * Whether a step mentions a lexicon entry (#1067). Single-token terms
 * match on presence anywhere in the step. Multi-token terms must
 * occur as a phrase — their tokens adjacent, in order, with the
 * existing singularization handling (`tokenMatches`) — not merely
 * co-present in the step: "sesame dressing" plus "chili oil" in one
 * step is not a mention of "sesame oil".
 */
const entryMentionedInStep = (
  entryTokens: string[],
  stepTokens: string[],
  stepForms: Set<string>,
): boolean =>
  entryTokens.length <= 1
    ? allTokensPresent(entryTokens, stepForms)
    : occurrenceStarts(stepTokens, entryTokens).length > 0;

type LexiconEntry = (typeof lexiconEntries)[number];

/** True when this entry's every occurrence in the step is a verb use. */
const isVerbOnlyEntry = (entry: LexiconEntry, stepTokens: string[]): boolean =>
  entry.tokens.length === 1 &&
  allOccurrencesAreVerbUses(stepTokens, entry.tokens);

const collectiveFormsForStep = (stepRawTokens: Set<string>): Set<string> =>
  new Set(
    collectiveEntries
      .filter(entry => entry.tokens.every(token => stepRawTokens.has(token)))
      .flatMap(entry => [...formsOf(entry.tokens)]),
  );

export const collectMissingIngredientWarnings = (
  instructions: StepLike[],
  listedTokenSets: string[][],
): MissingIngredientWarning[] => {
  const warnings: MissingIngredientWarning[] = [];
  const warnedTerms = new Set<string>();
  for (const instruction of instructions) {
    const stepTokens = tokenize(instruction.body);
    const stepForms = formsOf(stepTokens);
    // A collective term in this step ("the cheeses") refers to the
    // group — kind 3 warns on it, so the same noun must not ALSO warn
    // here as missing (#768 double-warning fix).
    const collectiveForms = collectiveFormsForStep(new Set(stepTokens));
    for (const entry of lexiconEntries) {
      if (warnedTerms.has(entry.name)) continue;
      if (!entryMentionedInStep(entry.tokens, stepTokens, stepForms)) continue;
      if (entry.tokens.every(token => collectiveForms.has(token))) continue;
      if (isVerbOnlyEntry(entry, stepTokens)) continue;
      if (lexiconTermCovered(entry.tokens, listedTokenSets)) continue;
      warnedTerms.add(entry.name);
      warnings.push({
        kind: 'missing-ingredient',
        ingredientName: entry.name,
        stepNumber: instruction.stepNumber,
      });
    }
  }
  return warnings;
};
