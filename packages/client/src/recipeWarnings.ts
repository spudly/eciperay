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
  tokenize,
} from './recipeWarningTokens.js';
import {allOccurrencesAreVerbUses} from './recipeWarningVerbs.js';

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
      if (
        entry.tokens.length === 1 &&
        allOccurrencesAreVerbUses(stepTokens, entry.tokens)
      ) {
        continue;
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
