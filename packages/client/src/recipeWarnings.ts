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

/**
 * Recipe warnings (#643 warnings tranche — Stephen's 2026-11-21
 * amendments to the #643 plan).
 *
 * Recipe owners see warnings about a recipe whenever they view it,
 * and recipe lists show a very small warning indicator on the
 * card/row. Three warning kinds:
 *
 * 1. `unmentioned-ingredient` — an ingredient on the list that no
 *    instruction references. Computed from stored data only
 *    (`computeUnreferencedIngredientWarnings` below): an ingredient
 *    whose id appears in no instruction's `ingredientReferences`.
 *    Stored links are the source of truth once linking has run
 *    (tranches 1–2: the deterministic matcher + the AI linking pass
 *    at generate/import/save populate them, and the editor's linking
 *    UI corrects them) — a text mention without a link is exactly
 *    the gap this warning prompts the owner to fix. A version with
 *    NO references at all (the legacy, never-linked library) never
 *    warns this way, matching cook mode's fallback semantics in
 *    `buildCookingModeSteps`: absent data is not a warning.
 * 2. `missing-ingredient` — an instruction mentioning an ingredient
 *    that is not on the list. Detected against a curated lexicon of
 *    common ingredient names: a lexicon term appearing in a step's
 *    text warns unless a listed ingredient covers it. This is the
 *    deterministic floor, reusing the tokenization/normalization
 *    that mirrors the server matcher's
 *    (`packages/server/src/lib/matchInstructionIngredients.ts`).
 *    Mentions the lexicon cannot see (pronoun references) are the AI
 *    linking pass's layer: it already runs at generate/import/save
 *    (tranche 2b) and persists its result as stored links, which
 *    kind 1 consumes — no new runtime AI call is made here.
 * 3. `collective-mention` — an instruction referring to ingredients
 *    collectively ("add the spices", "the cheeses", "the dry
 *    ingredients") instead of naming each one (#768; Stephen's
 *    2026-12-02 revision of that issue's plan: do not try to resolve
 *    collective mentions to ingredients — warn on them). Detected
 *    against the collective-term list in the lexicon module; one
 *    warning per term, at the first step using it. The warning is
 *    advisory, so detection is deliberately broad.
 *
 * Pure and host-shared so the web and app detail pages and lists
 * cannot drift on what counts as a warning.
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
 * Warning kind (a), from stored data only (#643 warnings tranche):
 * the listed ingredients whose id appears in no instruction's
 * `ingredientReferences`.
 *
 * A version with no references at all returns no warnings — the
 * legacy fallback shared with cook mode (`buildCookingModeSteps`):
 * a never-linked version has absent data, not unmentioned
 * ingredients. References naming no ingredient of the version are
 * ignored, exactly as cook mode ignores dangling references.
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
    const stepForms = formsOf(tokenize(instruction.body));
    // A collective term used in this step ("the cheeses") refers to
    // the group as a whole — kind 3 warns on it, so the same noun
    // must not ALSO warn here as a missing ingredient (#768 fix
    // round: "the cheeses" with cheddar listed double-warned as
    // missing "cheese" + collective "cheeses").
    const stepRawTokens = new Set(tokenize(instruction.body));
    const collectiveForms = collectiveFormsForStep(stepRawTokens);
    for (const entry of lexiconEntries) {
      if (warnedTerms.has(entry.name)) continue;
      if (!allTokensPresent(entry.tokens, stepForms)) continue;
      if (entry.tokens.every(token => collectiveForms.has(token))) continue;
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
