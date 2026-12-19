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

  it('feeds missing-step repair signals into the pass and keeps repairs propose-only (#1083)', async () => {
    let seenOptions:
      | {repairSignals?: {kind: string; preparationTerm?: string}[]}
      | undefined;
    const linkFn = jest.fn(
      async (
        ingredients: {id: string; name: string}[],
        instructions: {id: string; body: string}[],
        options?: {
          repairSignals?: {kind: string; preparationTerm?: string}[];
        },
      ) => {
        seenOptions = options;
        const sauce = ingredients.find(
          ingredient => ingredient.name === 'Tomato sauce',
        );
        return proposal({
          links: [
            // A link from the repaired step and a link naming the
            // repaired ingredient: neither may reach the saved input.
            {instructionId: 'repair-step-id', ingredientIds: [sauce?.id ?? '']},
            {
              instructionId: instructions[0]?.id ?? '',
              ingredientIds: ['repair-ingredient-id'],
            },
          ],
          repairs: {
            addedIngredients: [
              {id: 'repair-ingredient-id', name: 'Basil', aiAdded: true},
            ],
            addedSteps: [
              {id: 'repair-step-id', body: 'Warm the sauce.', aiAdded: true},
            ],
            source: 'ai',
          },
          unreferencedIngredientIds: [],
        });
      },
    );
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Tomato sauce'}, {name: 'Pasta'}],
        [{body: 'Boil the pasta in salted water.'}],
      ),
      linkFn,
    );
    expect(linkFn).toHaveBeenCalledTimes(1);
    expect(seenOptions?.repairSignals).toEqual([
      expect.objectContaining({
        kind: 'missing-step',
        preparationTerm: 'sauce',
        ingredientName: 'Tomato sauce',
      }),
    ]);
    // Repairs ride the proposal for the caller, but no repaired row
    // is persisted into the saved input and no link references one.
    expect(result.proposal?.repairs?.addedSteps).toHaveLength(1);
    expect(result.input.ingredients).toHaveLength(2);
    expect(result.input.instructions).toHaveLength(1);
    expect(result.input.instructions[0]?.ingredientReferences).not.toContain(
      'repair-ingredient-id',
    );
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

describe('finalizeImportedRecipeInput reparse source fallback (#1285 tranche 8)', () => {
  it('falls back to the input sourceUrl for reparse when the provenance detail is not a URL, and the callback reparses it', async () => {
    const originalFetch = globalThis.fetch;
    const html =
      '<html><head><script type="application/ld+json">' +
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Recipe',
        name: 'Tomato Pasta',
        recipeIngredient: ['200 g pasta'],
        recipeInstructions: [
          {'@type': 'HowToStep', text: 'Boil the pasta.'},
        ],
      }) +
      '</script></head><body></body></html>';
    globalThis.fetch = (async () =>
      new Response(html, {
        status: 200,
        headers: {'content-type': 'text/html'},
      })) as typeof fetch;
    try {
      let seenOptions:
        | {reparseSource?: () => Promise<unknown>}
        | undefined;
      const linkFn = jest.fn(
        async (
          _ingredients: {id: string; name: string}[],
          _instructions: {id: string; body: string}[],
          options?: {reparseSource?: () => Promise<unknown>},
        ) => {
          seenOptions = options;
          return proposal({});
        },
      );
      const input = {
        ...baseInput(
          [{name: 'Tomato sauce'}, {name: 'Pasta'}],
          [{body: 'Boil the pasta in salted water.'}],
        ),
        sourceUrl: 'https://example.com/tomato-pasta',
        provenance: {source: 'import_url', detail: 'a cookbook scan'} as never,
      };
      const result = await finalizeImportedRecipeInput(input, linkFn);
      expect(linkFn).toHaveBeenCalledTimes(1);
      expect(typeof seenOptions?.reparseSource).toBe('function');
      const reparsed = await seenOptions?.reparseSource?.();
      expect(reparsed).not.toBeNull();
      expect(result.aiLinkPassRan).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('finalizeImportedRecipeInput reparse source from provenance detail (#1285 tranche 7)', () => {
  it('uses the provenance detail URL itself for reparse when it is a URL', async () => {
    const originalFetch = globalThis.fetch;
    const fetchedUrls: string[] = [];
    const html =
      '<html><head><script type="application/ld+json">' +
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Recipe',
        name: 'Tomato Pasta',
        recipeIngredient: ['200 g pasta'],
        recipeInstructions: [
          {'@type': 'HowToStep', text: 'Boil the pasta.'},
        ],
      }) +
      '</script></head><body></body></html>';
    globalThis.fetch = (async (url: unknown) => {
      fetchedUrls.push(String(url));
      return new Response(html, {
        status: 200,
        headers: {'content-type': 'text/html'},
      });
    }) as typeof fetch;
    try {
      let seenOptions:
        | {reparseSource?: () => Promise<unknown>}
        | undefined;
      const linkFn = jest.fn(
        async (
          _ingredients: {id: string; name: string}[],
          _instructions: {id: string; body: string}[],
          options?: {reparseSource?: () => Promise<unknown>},
        ) => {
          seenOptions = options;
          return proposal({});
        },
      );
      const input = {
        ...baseInput(
          [{name: 'Tomato sauce'}, {name: 'Pasta'}],
          [{body: 'Boil the pasta in salted water.'}],
        ),
        sourceUrl: 'https://example.com/other-url',
        provenance: {
          source: 'import_url',
          detail: 'https://example.com/from-detail',
        } as never,
      };
      const result = await finalizeImportedRecipeInput(input, linkFn);
      expect(linkFn).toHaveBeenCalledTimes(1);
      expect(typeof seenOptions?.reparseSource).toBe('function');
      const reparsed = await seenOptions?.reparseSource?.();
      expect(reparsed).not.toBeNull();
      expect(fetchedUrls).toContain('https://example.com/from-detail');
      expect(result.aiLinkPassRan).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('finalizeImportedRecipeInput heading instructions and failure shapes (#1285 tranche 8)', () => {
  it('keeps a heading instruction reference-less through the warning and repair-signal projections', async () => {
    const linkFn = jest.fn(async () => proposal({source: 'matcher-only', notice: 'no AI'}));
    const input = baseInput(
      [{name: 'Cumin'}, {name: 'Paprika'}],
      [{body: 'Add the spices and stir.'}],
    );
    input.instructions.push({
      stepNumber: 2,
      body: 'For the dressing',
      kind: 'heading',
    } as never);
    const result = await finalizeImportedRecipeInput(input, linkFn);
    expect(linkFn).toHaveBeenCalledTimes(1);
    expect(result.input.instructions[1]?.kind).toBe('heading');
  });

  it('surfaces warnings unrepaired when the linking pass throws a non-Error value', async () => {
    const linkFn = jest.fn(async () => {
      throw 'linking exploded';
    });
    const result = await finalizeImportedRecipeInput(
      baseInput(
        [{name: 'Cumin'}, {name: 'Paprika'}],
        [{body: 'Add the spices and stir.'}],
      ),
      linkFn as never,
    );
    expect(result.repaired).toBe(false);
    expect(result.aiLinkPassRan).toBe(true);
    expect(result.warnings).toContainEqual(
      expect.objectContaining({kind: 'collective-mention', term: 'spices'}),
    );
  });
});
