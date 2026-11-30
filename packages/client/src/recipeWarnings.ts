import type {RecipeDetail} from '@eciperay/types';

import {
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
 * card/row. Two warning kinds:
 *
 * 1. `unmentioned-ingredient` — an ingredient on the list that the
 *    instructions never mention. An ingredient counts as mentioned
 *    when a step links it (`ingredientReferences`, tranches 1–2: the
 *    AI linking pass links collective/pronoun references text
 *    matching cannot see) OR when its name is mentioned in a step's
 *    text (the deterministic mention rule below, mirroring the
 *    server matcher's normalization in
 *    `packages/server/src/lib/matchInstructionIngredients.ts`).
 *    Counting both keeps legacy recipes with no stored links from
 *    warning on every ingredient their steps plainly name.
 * 2. `missing-ingredient` — an instruction mentioning an ingredient
 *    that is not on the list. Detected against a curated lexicon of
 *    common ingredient names: a lexicon term appearing in a step's
 *    text warns unless a listed ingredient covers it. This is the
 *    deterministic floor; the AI linking pass at generate/import/save
 *    time (tranche 2b) remains the layer that understands collective
 *    and pronoun references.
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
    };

type WarnableRecipe = Pick<RecipeDetail, 'ingredients' | 'instructions'>;


export const computeRecipeWarnings = (
  recipe: WarnableRecipe,
): RecipeWarning[] => {
  const warnings: RecipeWarning[] = [];
  const ingredients = recipe.ingredients.filter(
    ingredient => ingredient.name.trim().length > 0,
  );
  const instructions = [...recipe.instructions].sort(
    (a, b) => a.stepNumber - b.stepNumber,
  );

  const referencedIds = new Set(
    instructions.flatMap(instruction => instruction.ingredientReferences),
  );
  const allStepForms = formsOf(
    instructions.flatMap(instruction => tokenize(instruction.body)),
  );

  // Kind 1: listed but never mentioned (by link or by text).
  for (const ingredient of ingredients) {
    if (referencedIds.has(ingredient.id)) continue;
    const tokens = ingredientNameTokens(ingredient.name);
    if (!allTokensPresent(tokens, allStepForms)) {
      warnings.push({
        kind: 'unmentioned-ingredient',
        ingredientName: ingredient.name,
      });
    }
  }

  // Kind 2: mentioned in a step but not on the list.
  const listedTokenSets = ingredients.map(ingredient =>
    ingredientNameTokens(ingredient.name),
  );
  const warnedTerms = new Set<string>();
  for (const instruction of instructions) {
    const stepForms = formsOf(tokenize(instruction.body));
    for (const entry of lexiconEntries) {
      if (warnedTerms.has(entry.name)) continue;
      if (!allTokensPresent(entry.tokens, stepForms)) continue;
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

export const hasRecipeWarnings = (recipe: WarnableRecipe): boolean =>
  computeRecipeWarnings(recipe).length > 0;

/** The very small list indicator: appended to a warned recipe's list subtitle. */
export const RECIPE_WARNING_INDICATOR = '⚠';
