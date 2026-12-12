import {jest} from '@jest/globals';
import type {RecipeInput} from '@eciperay/types';

import {
  finalizeImportedRecipeInput,
  type RecipeWarning,
} from './importWarnings.js';
import type {IngredientLinkProposal} from './linkIngredientsWithAi.js';

const baseInput = (
  ingredients: {name: string}[],
  instructions: {body: string}[],
): RecipeInput => ({
  title: 'Test Salad',
  description: null,
  servings: 2,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  ingredients: ingredients.map((ingredient, index) => ({
    sortOrder: index,
    name: ingredient.name,
    quantity: null,
    unit: null,
    notes: null,
    isOptional: false,
  })),
  instructions: instructions.map((instruction, index) => ({
    stepNumber: index + 1,
    body: instruction.body,
  })),
  tagIds: [],
});

const proposal = (
  partial: Partial<IngredientLinkProposal>,
): IngredientLinkProposal => ({
  links: [],
  resolvedCollectives: [],
  rewordedSteps: [],
  unreferencedIngredientIds: [],
  source: 'ai',
  ...partial,
});

describe('finalizeImportedRecipeInput (#1068)', () => {
  it('surfaces a collective-mention warning in the import result', async () => {
    const linkFn = jest.fn(async () =>
      proposal({source: 'matcher-only', notice: 'no AI'}),
    );
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Cumin'}, {name: 'Paprika'}],
        [{body: 'Add the spices and stir.'}],
      ),
      linkFn,
    );
    expect(linkFn).toHaveBeenCalledTimes(1);
    expect(result.repaired).toBe(false);
    expect(result.input.instructions[0]?.body).toBe(
      'Add the spices and stir.',
    );
    expect(result.warnings).toContainEqual({
      kind: 'collective-mention',
      term: 'spices',
      stepNumber: 1,
    } satisfies RecipeWarning);
  });

  it('repairs a collective mention before save via the linking pass rewording', async () => {
    const linkFn = jest.fn(
      async (
        ingredients: {id: string; name: string}[],
        instructions: {id: string; body: string}[],
      ) => {
        const ids = ingredients.map(ingredient => ingredient.id);
        return proposal({
          links: instructions.map(instruction => ({
            instructionId: instruction.id,
            ingredientIds: ids,
          })),
          resolvedCollectives: instructions.map(instruction => ({
            instructionId: instruction.id,
            term: 'spices',
            ingredientIds: ids,
          })),
          rewordedSteps: instructions.map(instruction => ({
            instructionId: instruction.id,
            text: 'Add the cumin and paprika and stir.',
          })),
          unreferencedIngredientIds: [],
        });
      },
    );
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Cumin'}, {name: 'Paprika'}],
        [{body: 'Add the spices and stir.'}],
      ),
      linkFn,
    );
    expect(result.repaired).toBe(true);
    // Only the repaired version is saved: the step names the
    // ingredients and the collective warning is gone on re-check.
    expect(result.input.instructions[0]?.body).toBe(
      'Add the cumin and paprika and stir.',
    );
    expect(result.warnings).toEqual([]);
    // The repair's links are merged into the saved references.
    expect(result.input.instructions[0]?.ingredientReferences).toHaveLength(2);
  });

  it('surfaces a missing-ingredient warning without rewriting the step', async () => {
    const linkFn = jest.fn(async () => proposal({}));
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Edamame'}, {name: 'Cucumber'}],
        [
          {body: 'Cook the edamame and slice the cucumber.'},
          {body: 'Drizzle with sesame oil and serve.'},
        ],
      ),
      linkFn,
    );
    // No collective finding: the AI repair pass is never invoked, and
    // the (matcher false-positive class) warning is surfaced only.
    expect(linkFn).not.toHaveBeenCalled();
    expect(result.repaired).toBe(false);
    expect(result.input.instructions[1]?.body).toBe(
      'Drizzle with sesame oil and serve.',
    );
    expect(result.warnings).toContainEqual({
      kind: 'missing-ingredient',
      ingredientName: 'sesame oil',
      stepNumber: 2,
    } satisfies RecipeWarning);
  });

  it('generates ingredient references so unmentioned ingredients warn (Option A)', async () => {
    const linkFn = jest.fn(async () => proposal({}));
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Yellow onion'}, {name: 'Fresh parsley'}],
        [{body: 'Chop the yellow onion finely.'}],
      ),
      linkFn,
    );
    expect(linkFn).not.toHaveBeenCalled();
    // The deterministic matcher linked the onion pre-save…
    const onionId = result.input.ingredients[0]?.id;
    expect(result.input.instructions[0]?.ingredientReferences).toEqual([
      onionId,
    ]);
    // …so the never-mentioned parsley can now warn at import time.
    expect(result.warnings).toEqual([
      {kind: 'unmentioned-ingredient', ingredientName: 'Fresh parsley'},
    ] satisfies RecipeWarning[]);
  });

  it('returns no warnings for a clean import and does not call the AI pass', async () => {
    const linkFn = jest.fn(async () => proposal({}));
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Yellow onion'}, {name: 'Garlic'}],
        [{body: 'Chop the onion and garlic.'}],
      ),
      linkFn,
    );
    expect(linkFn).not.toHaveBeenCalled();
    expect(result.repaired).toBe(false);
    expect(result.warnings).toEqual([]);
  });

  it('never fails the import when the repair pass throws', async () => {
    const linkFn = jest.fn(async () => {
      throw new Error('AI unavailable');
    });
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Cumin'}, {name: 'Paprika'}],
        [{body: 'Add the spices and stir.'}],
      ),
      linkFn,
    );
    expect(result.repaired).toBe(false);
    expect(result.input.instructions[0]?.body).toBe(
      'Add the spices and stir.',
    );
    expect(result.warnings).toContainEqual({
      kind: 'collective-mention',
      term: 'spices',
      stepNumber: 1,
    } satisfies RecipeWarning);
  });
});
