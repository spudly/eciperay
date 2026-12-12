/**
 * Repair of missing ingredients / missing steps (#1083) — the first
 * step of the consolidated AI pass, ahead of linking/collective and
 * rewording (order: repair → link/collective → reword).
 *
 * Two repair sources, in order:
 * 1. REPARSE (imports only): the source URL is re-extracted; recovered
 *    ingredients/steps are true source data and win over AI completion.
 *    Reparsed text is source text — for non-original provenance it
 *    still flows through the #1081 reword step before a recipe built
 *    from it can be public (the linking pass's provenance guard is
 *    unchanged; repairs are proposals, never silently applied).
 * 2. AI COMPLETION: the model proposes the missing side only — a
 *    missing ingredient (with a sensible quantity) or a missing
 *    instruction step. AI-authored additions are flagged `aiAdded`.
 *
 * Everything here is a PROPOSAL: callers surface repairs for author
 * acceptance (editor) or before save (import, per #1068's direction).
 * Validation is strict: a proposed ingredient whose name duplicates an
 * existing (or already-proposed) ingredient is dropped, and a proposed
 * step that references no existing-or-repaired ingredient is dropped.
 */

import type {
  MatchableIngredient,
  MatchableInstruction,
} from './matchInstructionIngredients.js';

/** A repairable gap the pass was asked to fix (#1083). */
export type RepairSignal =
  | {
      kind: 'missing-ingredient';
      /** The ingredient name a step mentions but the list lacks. */
      ingredientName: string;
      /** The step that mentions it, when known. */
      instructionId?: string;
    }
  | {
      kind: 'missing-step';
      /** The preparation term whose making step is missing, e.g. "sauce". */
      preparationTerm: string;
      /** The implicated listed ingredient, when known. */
      ingredientId?: string;
      ingredientName?: string;
      /** The step referencing the preparation, when known. */
      instructionId?: string;
    };

type ProposedIngredientRepair = {
  /** Caller-assigned ID for the proposed ingredient row. */
  id: string;
  name: string;
  /** A sensible quantity for AI completions; reparsed text when reparsed. */
  quantityText?: string;
  /** True when the AI authored this addition; false for reparsed source data. */
  aiAdded: boolean;
};

type ProposedStepRepair = {
  /** Caller-assigned ID for the proposed instruction row. */
  id: string;
  body: string;
  /** Insert after this instruction; absent = append at the end. */
  afterInstructionId?: string;
  /** True when the AI authored this addition; false for reparsed source data. */
  aiAdded: boolean;
};

export type RecipeRepairs = {
  addedIngredients: ProposedIngredientRepair[];
  addedSteps: ProposedStepRepair[];
  /** Which source produced the repairs (`mixed` when both did). */
  source: 'reparse' | 'ai' | 'mixed' | 'none';
};

/**
 * Preparation-class terms (mirrors the client lexicon in
 * recipeWarningMissingStep.ts): nouns for things a cook makes in a
 * step of their own before using them.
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

const PREPARATION_VERBS = new Set([
  'blend',
  'combine',
  'knead',
  'make',
  'mix',
  'prepare',
  'whisk',
]);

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
  const tokens = body.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!tokens.includes(term)) return false;
  return tokens.some((token, index) => {
    if (USE_VERBS.has(token)) return true;
    return (
      (token === 'stir' || token === 'fold') && tokens[index + 1] === 'in'
    );
  });
};

const tokenSetOf = (text: string): Set<string> =>
  new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));

/**
 * Missing-step signals derivable from stored data alone (the import
 * path has no client warnings): an unreferenced preparation-class
 * ingredient, or a step referencing a preparation no step performs.
 * Mirrors collectMissingStepWarnings on the client.
 */
export const missingStepSignalsForRecipe = (
  ingredients: {id: string; name: string}[],
  instructions: {
    id: string;
    body: string;
    ingredientReferences?: string[];
  }[],
): RepairSignal[] => {
  const signals: RepairSignal[] = [];
  const warnedTerms = new Set<string>();
  const listedIds = new Set(ingredients.map(ingredient => ingredient.id));
  const referencedIds = new Set(
    instructions.flatMap(instruction =>
      (instruction.ingredientReferences ?? []).filter(id => listedIds.has(id)),
    ),
  );
  const termOf = (name: string): string | undefined =>
    PREPARATION_TERMS.find(term => tokenSetOf(name).has(term));
  if (referencedIds.size > 0) {
    for (const ingredient of ingredients) {
      const term = termOf(ingredient.name);
      if (!term || referencedIds.has(ingredient.id)) continue;
      if (warnedTerms.has(term)) continue;
      warnedTerms.add(term);
      signals.push({
        kind: 'missing-step',
        preparationTerm: term,
        ingredientId: ingredient.id,
        ingredientName: ingredient.name,
      });
    }
  }
  for (const instruction of instructions) {
    for (const term of PREPARATION_TERMS) {
      if (warnedTerms.has(term)) continue;
      if (!stepUsesPreparation(instruction.body, term)) continue;
      const performed = instructions.some(candidate => {
        const candidateTokens = tokenSetOf(candidate.body);
        return (
          candidateTokens.has(term) &&
          [...candidateTokens].some(token => PREPARATION_VERBS.has(token))
        );
      });
      if (performed) continue;
      warnedTerms.add(term);
      const ingredient = ingredients.find(
        candidate => termOf(candidate.name) === term,
      );
      signals.push({
        kind: 'missing-step',
        preparationTerm: term,
        ...(ingredient
          ? {ingredientId: ingredient.id, ingredientName: ingredient.name}
          : {}),
        instructionId: instruction.id,
      });
    }
  }
  return signals;
};

/** Raw reparsed recipe data (ingredient/step text, no IDs). */
export type ReparsedRecipe = {
  ingredients: string[];
  instructions: string[];
};

/** Raw AI repair output, before validation. */
export type AiRepairOutput = {
  addedIngredients: {name: string; quantityText?: string}[];
  addedSteps: {body: string; afterInstructionId?: string}[];
};

export const EMPTY_REPAIRS: RecipeRepairs = {
  addedIngredients: [],
  addedSteps: [],
  source: 'none',
};

const normalizeName = (name: string): string =>
  name.trim().toLowerCase().replaceAll(/\s+/g, ' ');

const nameTokens = (name: string): Set<string> =>
  new Set(
    normalizeName(name)
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  );

/** True when `text` mentions the ingredient name (any name token present). */
const textMentionsIngredient = (text: string, name: string): boolean => {
  const tokens = nameTokens(text);
  const wanted = [...nameTokens(name)];
  return wanted.length > 0 && wanted.some(token => tokens.has(token));
};

/**
 * Repairs recovered from a reparse (#1083 step 1): a missing ingredient
 * is recovered when the reparse lists a matching name the recipe
 * lacks; a missing step is recovered when a reparsed instruction the
 * recipe lacks performs/references the implicated preparation (or,
 * for a signal with no term match, any new instruction at all is not
 * enough — the step must mention the preparation term).
 */
export const repairsFromReparse = (
  signals: RepairSignal[],
  reparsed: ReparsedRecipe,
  existingIngredients: MatchableIngredient[],
  existingInstructions: MatchableInstruction[],
  makeId: () => string,
): {repairs: RecipeRepairs; remaining: RepairSignal[]} => {
  const existingNames = new Set(
    existingIngredients.map(ingredient => normalizeName(ingredient.name)),
  );
  const existingBodies = new Set(
    existingInstructions.map(instruction => normalizeName(instruction.body)),
  );
  const addedIngredients: ProposedIngredientRepair[] = [];
  const addedSteps: ProposedStepRepair[] = [];
  const remaining: RepairSignal[] = [];

  for (const signal of signals) {
    if (signal.kind === 'missing-ingredient') {
      const recovered = reparsed.ingredients.find(
        name =>
          normalizeName(name) === normalizeName(signal.ingredientName) &&
          !existingNames.has(normalizeName(name)),
      );
      if (recovered) {
        existingNames.add(normalizeName(recovered));
        addedIngredients.push({
          id: makeId(),
          name: recovered,
          aiAdded: false,
        });
      } else {
        remaining.push(signal);
      }
      continue;
    }
    // missing-step: a reparsed instruction mentioning the preparation
    // term that the recipe does not already carry.
    const recoveredStep = reparsed.instructions.find(
      body =>
        !existingBodies.has(normalizeName(body)) &&
        textMentionsIngredient(body, signal.preparationTerm),
    );
    if (recoveredStep) {
      existingBodies.add(normalizeName(recoveredStep));
      addedSteps.push({id: makeId(), body: recoveredStep, aiAdded: false});
    } else {
      remaining.push(signal);
    }
  }
  return {
    repairs: {
      addedIngredients,
      addedSteps,
      source:
        addedIngredients.length + addedSteps.length > 0 ? 'reparse' : 'none',
    },
    remaining,
  };
};

/**
 * Validate raw AI repair output (#1083 step 2): duplicate ingredient
 * names (against the recipe and each other) are dropped; steps that
 * reference no existing-or-repaired ingredient are dropped; steps
 * duplicating an existing step body are dropped.
 */
export const validateAiRepairs = (
  output: AiRepairOutput,
  existingIngredients: MatchableIngredient[],
  existingInstructions: MatchableInstruction[],
  makeId: () => string,
): RecipeRepairs => {
  const knownNames = new Set(
    existingIngredients.map(ingredient => normalizeName(ingredient.name)),
  );
  const addedIngredients: ProposedIngredientRepair[] = [];
  for (const candidate of output.addedIngredients) {
    const name = candidate.name.trim();
    if (!name || knownNames.has(normalizeName(name))) continue;
    knownNames.add(normalizeName(name));
    addedIngredients.push({
      id: makeId(),
      name,
      ...(candidate.quantityText?.trim()
        ? {quantityText: candidate.quantityText.trim()}
        : {}),
      aiAdded: true,
    });
  }
  const referenceableNames = [
    ...existingIngredients.map(ingredient => ingredient.name),
    ...addedIngredients.map(ingredient => ingredient.name),
  ];
  const instructionIds = new Set(
    existingInstructions.map(instruction => instruction.id),
  );
  const existingBodies = new Set(
    existingInstructions.map(instruction => normalizeName(instruction.body)),
  );
  const addedSteps: ProposedStepRepair[] = [];
  for (const candidate of output.addedSteps) {
    const body = candidate.body.trim();
    if (!body || existingBodies.has(normalizeName(body))) continue;
    if (
      !referenceableNames.some(name => textMentionsIngredient(body, name))
    ) {
      continue;
    }
    existingBodies.add(normalizeName(body));
    addedSteps.push({
      id: makeId(),
      body,
      ...(candidate.afterInstructionId &&
      instructionIds.has(candidate.afterInstructionId)
        ? {afterInstructionId: candidate.afterInstructionId}
        : {}),
      aiAdded: true,
    });
  }
  return {
    addedIngredients,
    addedSteps,
    source:
      addedIngredients.length + addedSteps.length > 0 ? 'ai' : 'none',
  };
};

/** Merge two repair sets (reparse first, AI second), fixing the source tag. */
export const combineRepairs = (
  first: RecipeRepairs,
  second: RecipeRepairs,
): RecipeRepairs => {
  const addedIngredients = [
    ...first.addedIngredients,
    ...second.addedIngredients,
  ];
  const addedSteps = [...first.addedSteps, ...second.addedSteps];
  const sources = new Set([first.source, second.source]);
  sources.delete('none');
  return {
    addedIngredients,
    addedSteps,
    source:
      sources.size === 0
        ? 'none'
        : sources.size > 1
          ? 'mixed'
          : [...sources][0] === 'ai'
            ? 'ai'
            : 'reparse',
  };
};

/** True when every signal has a corresponding repair in the set. */
export const repairsCoverSignals = (
  signals: RepairSignal[],
  repairs: RecipeRepairs,
): boolean =>
  signals.every(signal =>
    signal.kind === 'missing-ingredient'
      ? repairs.addedIngredients.some(
          ingredient =>
            normalizeName(ingredient.name) ===
            normalizeName(signal.ingredientName),
        )
      : repairs.addedSteps.some(step =>
          textMentionsIngredient(step.body, signal.preparationTerm),
        ),
  );

/**
 * Apply repairs to the working recipe (pure): repaired ingredients
 * append to the list; repaired steps insert after their anchor (or
 * append). The result is the completed recipe linking/rewording run on.
 */
export const applyRepairsToRecipe = (
  ingredients: MatchableIngredient[],
  instructions: MatchableInstruction[],
  repairs: RecipeRepairs,
): {
  ingredients: MatchableIngredient[];
  instructions: MatchableInstruction[];
} => {
  const nextIngredients = [
    ...ingredients,
    ...repairs.addedIngredients.map(ingredient => ({
      id: ingredient.id,
      name: ingredient.name,
    })),
  ];
  const nextInstructions = [...instructions];
  for (const step of repairs.addedSteps) {
    const entry = {id: step.id, body: step.body};
    const anchorIndex = step.afterInstructionId
      ? nextInstructions.findIndex(
          instruction => instruction.id === step.afterInstructionId,
        )
      : -1;
    if (anchorIndex >= 0) {
      nextInstructions.splice(anchorIndex + 1, 0, entry);
    } else {
      nextInstructions.push(entry);
    }
  }
  return {ingredients: nextIngredients, instructions: nextInstructions};
};
