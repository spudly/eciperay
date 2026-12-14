import {tokenize} from './recipeWarningTokens.js';

/**
 * Missing-step detection (#1083), inferred from two signals (no
 * dedicated detector exists in stored data): (a) an
 * `unmentioned-ingredient` implying a preparation step — a
 * sauce/dough/marinade-class ingredient no step references, likely
 * orphaned when its making step was dropped; and (b) a step
 * referencing a preparation no step performs ("pour the sauce").
 * The warning is REPAIRABLE: it carries the implicated ingredient /
 * instruction IDs so the #1083 repair pass knows which side is missing.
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
const PREPARATION_TERMS: readonly string[] = [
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
  'whisk',
]);

/**
 * Verbs that USE a finished preparation in a step ("pour the sauce",
 * "coat in the marinade"). Signal (b) requires one: a step that merely
 * handles the preparation as its workpiece ("shaping the dough",
 * "rolling out the dough") does not imply a missing making step.
 */
const USE_VERBS = new Set([
  'add',
  'brush',
  'coat',
  'drizzle',
  'fold',
  'ladle',
  'pour',
  'serve',
  'spoon',
  'spread',
  'top',
  'toss',
]);

const stepUsesPreparation = (body: string, term: string): boolean => {
  const tokens = tokenize(body);
  if (!tokens.includes(term)) return false;
  return tokens.some((token, index) => {
    if (USE_VERBS.has(token)) return true;
    // "stir in the sauce" / "fold in the batter" use a preparation;
    // plain "stir the sauce" performs it.
    return (
      (token === 'stir' || token === 'fold') && tokens[index + 1] === 'in'
    );
  });
};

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

const collectUnmentionedPreparationWarnings = (
  ingredients: IngredientLike[],
  instructions: InstructionLike[],
  warnedTerms: Set<string>,
  warnings: MissingStepWarning[],
): void => {
  const listedIds = new Set(ingredients.map(ingredient => ingredient.id));
  const referencedIds = new Set(
    instructions.flatMap(instruction =>
      (instruction.ingredientReferences ?? []).filter(id => listedIds.has(id)),
    ),
  );
  if (referencedIds.size === 0) return;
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
};

const collectUnperformedPreparationWarnings = (
  ingredients: IngredientLike[],
  instructions: InstructionLike[],
  warnedTerms: Set<string>,
  warnings: MissingStepWarning[],
): void => {
  for (const instruction of instructions) {
    for (const term of PREPARATION_TERMS) {
      if (warnedTerms.has(term)) continue;
      if (!stepUsesPreparation(instruction.body, term)) continue;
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
};

export const collectMissingStepWarnings = (
  ingredients: IngredientLike[],
  instructions: InstructionLike[],
): MissingStepWarning[] => {
  const warnings: MissingStepWarning[] = [];
  const warnedTerms = new Set<string>();
  collectUnmentionedPreparationWarnings(
    ingredients,
    instructions,
    warnedTerms,
    warnings,
  );
  collectUnperformedPreparationWarnings(
    ingredients,
    instructions,
    warnedTerms,
    warnings,
  );
  return warnings;
};
