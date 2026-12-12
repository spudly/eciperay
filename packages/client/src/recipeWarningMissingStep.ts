import {tokenize} from './recipeWarningTokens.js';

/**
 * Missing-step detection (#1083). A missing *step* has no dedicated
 * detector in the stored data, so it is inferred from two signals:
 *
 * (a) an `unmentioned-ingredient` whose ingredient implies a
 * preparation step — a sauce/dough/marinade-class ingredient (the
 * preparation lexicon below) that no step references was most likely
 * orphaned when its making step was dropped; and
 * (b) a step referencing a preparation no step performs — "pour the
 * sauce over the pasta" when no step makes the sauce.
 *
 * The warning is REPAIRABLE: it carries the implicated ingredient /
 * instruction IDs so the #1083 repair pass (reparse first, then AI
 * completion) knows exactly which side is missing. Pure and
 * test-covered like the other warning kinds.
 */
export type MissingStepWarning = {
  kind: 'missing-step';
  /** The preparation term as written, e.g. "sauce". */
  preparationTerm: string;
  /** The implicated listed ingredient's ID, when signal (a) fired. */
  ingredientId?: string;
  /** The implicated listed ingredient's display name, when known. */
  ingredientName?: string;
  /** The implicated instruction's ID, when signal (b) fired. */
  instructionId?: string;
  /** 1-based step number of the referencing step, when signal (b) fired. */
  stepNumber?: number;
};

/**
 * Preparation-class terms (#1083): nouns for things a cook MAKES in a
 * step of their own before using them. An unmentioned ingredient in
 * this class, or a step referencing one of these with no performing
 * step, implies the making step is missing.
 */
export const PREPARATION_TERMS: readonly string[] = [
  'batter',
  'dough',
  'dressing',
  'filling',
  'frosting',
  'glaze',
  'marinade',
  'rub',
  'sauce',
  'topping',
];

/** Verbs that PERFORM a preparation when paired with its term in one step. */
const PREPARATION_VERBS = new Set([
  'blend',
  'combine',
  'knead',
  'make',
  'mix',
  'prepare',
  'stir',
  'whisk',
]);

type IngredientLike = {id: string; name: string};
type InstructionLike = {
  id: string;
  body: string;
  stepNumber: number;
  ingredientReferences?: string[];
};

const preparationTermOfName = (name: string): string | undefined => {
  const tokens = new Set(tokenize(name));
  return PREPARATION_TERMS.find(term => tokens.has(term));
};

/** True when some step performs the preparation (verb + term in one step). */
const preparationIsPerformed = (
  instructions: InstructionLike[],
  term: string,
): boolean =>
  instructions.some(instruction => {
    const tokens = tokenize(instruction.body);
    return (
      tokens.includes(term) &&
      tokens.some(token => PREPARATION_VERBS.has(token))
    );
  });

export const collectMissingStepWarnings = (
  ingredients: IngredientLike[],
  instructions: InstructionLike[],
): MissingStepWarning[] => {
  const warnings: MissingStepWarning[] = [];
  const warnedTerms = new Set<string>();

  // Signal (a): an unmentioned preparation-class ingredient. Mirrors
  // the unmentioned-ingredient rule: a version with no references at
  // all never warns (legacy link-less data).
  const listedIds = new Set(ingredients.map(ingredient => ingredient.id));
  const referencedIds = new Set(
    instructions.flatMap(instruction =>
      (instruction.ingredientReferences ?? []).filter(id => listedIds.has(id)),
    ),
  );
  if (referencedIds.size > 0) {
    for (const ingredient of ingredients) {
      const term = preparationTermOfName(ingredient.name);
      if (!term || referencedIds.has(ingredient.id)) continue;
      if (warnedTerms.has(term)) continue;
      warnedTerms.add(term);
      warnings.push({
        kind: 'missing-step',
        preparationTerm: term,
        ingredientId: ingredient.id,
        ingredientName: ingredient.name,
      });
    }
  }

  // Signal (b): a step references a preparation ("the sauce") that no
  // step performs. The performing check runs over ALL steps, so a
  // recipe that does make its sauce never warns.
  for (const instruction of instructions) {
    const tokens = new Set(tokenize(instruction.body));
    for (const term of PREPARATION_TERMS) {
      if (!tokens.has(term) || warnedTerms.has(term)) continue;
      if (preparationIsPerformed(instructions, term)) continue;
      warnedTerms.add(term);
      const ingredient = ingredients.find(
        candidate => preparationTermOfName(candidate.name) === term,
      );
      warnings.push({
        kind: 'missing-step',
        preparationTerm: term,
        ...(ingredient
          ? {ingredientId: ingredient.id, ingredientName: ingredient.name}
          : {}),
        instructionId: instruction.id,
        stepNumber: instruction.stepNumber,
      });
    }
  }
  return warnings;
};
