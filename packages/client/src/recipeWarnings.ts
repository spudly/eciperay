import type {RecipeDetail} from '@eciperay/types';

import {
  collectiveEntries,
  lexiconEntries,
  lexiconTermCovered,
} from './recipeWarningLexicon.js';
import {
  allTokensPresent,
  formsOf,
  ingredientNameTokens,
  singularize,
  tokenize,
} from './recipeWarningTokens.js';

/**
 * Recipe warnings (#643 warnings tranche). Owners see warnings on view;
 * lists show a small indicator. Kinds: (1) `unmentioned-ingredient` -
 * a listed ingredient no instruction references, from stored data only
 * (a version with no references never warns); (2) `missing-ingredient` -
 * a lexicon term in a step's text that no listed ingredient covers;
 * (3) `collective-mention` - a collective term ("add the spices") used
 * instead of naming ingredients (#768), one warning per term. Pure and
 * host-shared so web and app cannot drift.
 */

export type RecipeWarning =
  | {
      kind: 'unmentioned-ingredient';
      /** The listed ingredient's display name. */
      ingredientName: string;
    }
  | {
      kind: 'missing-ingredient';
      /** The mentioned ingredient's lexicon display name. */
      ingredientName: string;
      /** 1-based step number of the first step mentioning it. */
      stepNumber: number;
    }
  | {
      kind: 'collective-mention';
      /** The collective term as written, e.g. "spices". */
      term: string;
      /** 1-based step number of the first step using the term. */
      stepNumber: number;
    };

type WarnableRecipe = Pick<RecipeDetail, 'ingredients' | 'instructions'>;

export type UnmentionedIngredientWarning = Extract<
  RecipeWarning,
  {kind: 'unmentioned-ingredient'}
>;

/**
 * Warning kind (a), from stored data only (#643): listed ingredients
 * whose id appears in no instruction's `ingredientReferences`. A version
 * with no references returns no warnings (legacy fallback shared with
 * cook mode); dangling references are ignored, as in cook mode.
 */
export const computeUnreferencedIngredientWarnings = (
  recipe: WarnableRecipe,
): UnmentionedIngredientWarning[] => {
  const ingredients = recipe.ingredients.filter(
    ingredient => ingredient.name.trim().length > 0,
  );
  const listedIds = new Set(ingredients.map(ingredient => ingredient.id));
  const referencedIds = new Set(
    recipe.instructions.flatMap(instruction =>
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- payloads from before #643 (and the web e2e fixtures) omit ingredientReferences, whatever the current type says; the pre-#643 computation tolerated the absent field and the list render must too
      (instruction.ingredientReferences ?? []).filter(id =>
        listedIds.has(id),
      ),
    ),
  );
  if (referencedIds.size === 0) return [];
  return ingredients
    .filter(ingredient => !referencedIds.has(ingredient.id))
    .map(ingredient => ({
      kind: 'unmentioned-ingredient' as const,
      ingredientName: ingredient.name,
    }));
};

type CollectiveEntry = (typeof collectiveEntries)[number];

const collectiveFormsForStep = (stepRawTokens: Set<string>): Set<string> =>
  new Set(
    collectiveEntries
      .filter(entry => entry.tokens.every(token => stepRawTokens.has(token)))
      .flatMap(entry => [...formsOf(entry.tokens)]),
  );

/**
 * Noun/verb collisions (#1038): some lexicon terms double as cooking
 * verbs — "cream together the butter and sugar", "flour the surface",
 * "butter the pan", "sugar the rim". A verb use is not an ingredient
 * mention, so an occurrence in one of the verb shapes below must not
 * flag the term as missing. An occurrence counts as a verb use when
 * the term is a single token and is followed by:
 * - "together" ("cream together …");
 * - a determiner/possessive opening its direct object ("cream the
 *   butter", "flour your hands", "butter a dish");
 * - another lexicon ingredient naming its direct object ("cream
 *   butter and sugar until fluffy");
 * - "and" plus a coordinated verb in one of the shapes above
 *   ("butter and flour the pan" — both verbs share the object);
 * or when it opens the step (imperative position) and is not followed
 * by an auxiliary/preposition ("Flour the surface", "Cream butter…"
 * vs. the noun-subject "Butter in the pan melts").
 * Audit note: "oil the pan" / "salt the water" cannot flag today —
 * neither "oil" nor "salt" is a single-token lexicon entry (oils are
 * multi-token: "olive oil", …) — and this check keeps them safe if a
 * single-token entry is ever added. A term still flags when ANY
 * occurrence in the step is a genuine noun mention.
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

const collectMissingIngredientWarnings = (
  instructions: WarnableRecipe['instructions'],
  listedTokenSets: string[][],
): RecipeWarning[] => {
  const warnings: RecipeWarning[] = [];
  const warnedTerms = new Set<string>();
  for (const instruction of instructions) {
    const stepTokens = tokenize(instruction.body);
    const stepForms = formsOf(stepTokens);
    // A collective term used in this step ("the cheeses") refers to
    // the group as a whole — kind 3 warns on it, so the same noun
    // must not ALSO warn here as a missing ingredient (#768 fix
    // round: "the cheeses" with cheddar listed double-warned as
    // missing "cheese" + collective "cheeses").
    const stepRawTokens = new Set(stepTokens);
    const collectiveForms = collectiveFormsForStep(stepRawTokens);
    for (const entry of lexiconEntries) {
      if (warnedTerms.has(entry.name)) continue;
      if (!allTokensPresent(entry.tokens, stepForms)) continue;
      if (entry.tokens.every(token => collectiveForms.has(token))) continue;
      // #1038: a term used only as a verb in this step ("cream
      // together", "flour the surface") is not an ingredient mention.
      // Entries with no consecutive occurrence keep the bag-of-tokens
      // behavior above; multi-token entries are never verb phrases.
      if (entry.tokens.length === 1) {
        const starts = occurrenceStarts(stepTokens, entry.tokens);
        if (
          starts.length > 0 &&
          starts.every(start => isVerbUseAt(stepTokens, start))
        ) {
          continue;
        }
      }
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

const specificCollectiveTokens = (matched: CollectiveEntry[]): Set<string> =>
  new Set(
    matched
      .filter(entry => entry.tokens.length > 1)
      .flatMap(entry => entry.tokens),
  );

const isSuppressedGenericTerm = (
  entry: CollectiveEntry,
  specificTokens: Set<string>,
): boolean =>
  entry.tokens.length === 1 &&
  /* c8 ignore next -- collective entries are built by splitting non-empty term names, so tokens[0] is always defined; the ?? '' fallback is defensive only */
  specificTokens.has(entry.tokens[0] ?? '');

const collectCollectiveMentionWarnings = (
  instructions: WarnableRecipe['instructions'],
): RecipeWarning[] => {
  const warnings: RecipeWarning[] = [];
  const warnedCollectiveTerms = new Set<string>();
  for (const instruction of instructions) {
    // Collective terms match as written (no singularization): "add
    // the cheese" names one ingredient and must not warn, while "add
    // the cheeses" refers to the group.
    const stepTokens = new Set(tokenize(instruction.body));
    const matched = collectiveEntries.filter(
      entry =>
        !warnedCollectiveTerms.has(entry.name) &&
        entry.tokens.every(token => stepTokens.has(token)),
    );
    const specificTokens = specificCollectiveTokens(matched);
    for (const entry of matched) {
      if (isSuppressedGenericTerm(entry, specificTokens)) {
        continue;
      }
      warnedCollectiveTerms.add(entry.name);
      warnings.push({
        kind: 'collective-mention',
        term: entry.name,
        stepNumber: instruction.stepNumber,
      });
    }
  }
  return warnings;
};

export const computeRecipeWarnings = (
  recipe: WarnableRecipe,
): RecipeWarning[] => {
  const ingredients = recipe.ingredients.filter(
    ingredient => ingredient.name.trim().length > 0,
  );
  const instructions = [...recipe.instructions].sort(
    (a, b) => a.stepNumber - b.stepNumber,
  );
  const listedTokenSets = ingredients.map(ingredient =>
    ingredientNameTokens(ingredient.name),
  );
  return [
    // Kind 1: listed but referenced by no instruction (stored links
    // only; a link-less version never warns — see the helper above).
    ...computeUnreferencedIngredientWarnings(recipe),
    // Kind 2: mentioned in a step but not on the list.
    ...collectMissingIngredientWarnings(instructions, listedTokenSets),
    // Kind 3: a step referring to ingredients collectively instead of
    // naming each one (#768). One warning per term, at its first step.
    // A specific phrase ("dry ingredients") suppresses the generic
    // term it contains ("ingredients") in the same step — one warning
    // per collective reference, not two.
    ...collectCollectiveMentionWarnings(instructions),
  ];
};

export const hasRecipeWarnings = (recipe: WarnableRecipe): boolean =>
  computeRecipeWarnings(recipe).length > 0;

/** The very small list indicator: appended to a warned recipe's list subtitle. */
export const RECIPE_WARNING_INDICATOR = '⚠';
