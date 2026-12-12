import type {RecipeDetail} from '@eciperay/types';

import {collectiveEntries} from './recipeWarningLexicon.js';
import {
  collectMissingIngredientWarnings,
  type MissingIngredientWarning,
} from './recipeWarningMissing.js';
import {
  collectMissingStepWarnings,
  type MissingStepWarning,
} from './recipeWarningMissingStep.js';
import {ingredientNameTokens, tokenize} from './recipeWarningTokens.js';

/**
 * Recipe warnings (#643 warnings tranche). Owners see warnings on view;
 * lists show a small indicator. Kinds: (1) `unmentioned-ingredient` -
 * a listed ingredient no instruction references, from stored data only
 * (a version with no references never warns); (2) `missing-ingredient` -
 * a lexicon term in a step's text that no listed ingredient covers;
 * (3) `collective-mention` - a collective term ("add the spices") used
 * instead of naming ingredients (#768), one warning per term, unless
 * the step's stored links already resolve the collective (#1081). (4)
 * `missing-step` — a preparation (sauce/dough/marinade class) no step
 * makes (#1083): the repairable signal the repair pass consumes. Pure and
 * host-shared so web and app cannot drift.
 */

export type RecipeWarning =
  | {
      kind: 'unmentioned-ingredient';
      /** The listed ingredient's display name. */
      ingredientName: string;
    }
  | MissingIngredientWarning
  | MissingStepWarning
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

/**
 * Link coverage for a collective reference (#1081): the linking pass
 * resolves a collective ("add the vegetables") by linking the member
 * ingredients to the step, and those members are exactly the linked
 * ingredients the step's text does NOT name. Two or more such links
 * are the signature of a resolved collective, so the warning clears
 * itself once linking has run — no separate collective workflow.
 */
const stepLinksCoverCollective = (
  instruction: WarnableRecipe['instructions'][number],
  ingredientsById: Map<string, WarnableRecipe['ingredients'][number]>,
  stepTokens: Set<string>,
): boolean => {
  const unnamedLinked = new Set<string>();
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- pre-#643 payloads may omit ingredientReferences (see computeUnreferencedIngredientWarnings)
  for (const id of instruction.ingredientReferences ?? []) {
    const ingredient = ingredientsById.get(id);
    if (!ingredient) continue;
    const nameTokens = ingredientNameTokens(ingredient.name);
    if (nameTokens.length > 0 && !nameTokens.some(t => stepTokens.has(t))) {
      unnamedLinked.add(id);
    }
  }
  return unnamedLinked.size >= 2;
};

const collectStepCollectiveWarnings = (
  instruction: WarnableRecipe['instructions'][number],
  ingredientsById: Map<string, WarnableRecipe['ingredients'][number]>,
  warnedCollectiveTerms: Set<string>,
  warnings: RecipeWarning[],
): void => {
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
    if (isSuppressedGenericTerm(entry, specificTokens)) continue;
    // #1081: a collective already resolved by stored links does not
    // warn at this step. A later step using the same term without
    // covering links still warns (the term is not marked warned).
    if (stepLinksCoverCollective(instruction, ingredientsById, stepTokens)) {
      continue;
    }
    warnedCollectiveTerms.add(entry.name);
    warnings.push({
      kind: 'collective-mention',
      term: entry.name,
      stepNumber: instruction.stepNumber,
    });
  }
};

const collectCollectiveMentionWarnings = (
  instructions: WarnableRecipe['instructions'],
  ingredients: WarnableRecipe['ingredients'],
): RecipeWarning[] => {
  const warnings: RecipeWarning[] = [];
  const warnedCollectiveTerms = new Set<string>();
  const ingredientsById = new Map(
    ingredients.map(ingredient => [ingredient.id, ingredient]),
  );
  for (const instruction of instructions) {
    collectStepCollectiveWarnings(
      instruction,
      ingredientsById,
      warnedCollectiveTerms,
      warnings,
    );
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
    ...collectCollectiveMentionWarnings(instructions, ingredients),
    // Kind 4: a preparation no step makes (#1083) — the missing-step
    // signal the repair pass (reparse, then AI completion) consumes.
    ...collectMissingStepWarnings(ingredients, instructions),
  ];
};

export const hasRecipeWarnings = (recipe: WarnableRecipe): boolean =>
  computeRecipeWarnings(recipe).length > 0;

/** The very small list indicator: appended to a warned recipe's list subtitle. */
export const RECIPE_WARNING_INDICATOR = '⚠';
