import {jest} from '@jest/globals';
import type {RecipeImport} from '@eciperay/types';

import {
  cleanImportedRecipeDescription,
  rewriteImportedDescription,
} from './rewriteImportedDescription.js';

const recipe: RecipeImport = {
  title: 'Weeknight Pasta',
  description:
    'My grandmother made this pasta every Sunday after church, and the whole neighborhood would drift in when they smelled it — a rich tomato sauce with basil that simmers while the pasta boils.',
  servings: 4,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  sourceUrl: 'https://recipe.example.com/pasta',
  ingredients: [
    {
      sortOrder: 0,
      name: 'pasta',
      quantity: 200,
      unit: 'g',
      notes: null,
      isOptional: false,
    },
  ],
  instructions: [{stepNumber: 1, body: 'Boil water'}],
};

const REWRITTEN =
  'Pasta folded through a slow-simmered tomato and basil sauce.';

const makeClient = (
  create: jest.Mock<() => Promise<{content: {type: string; text: string}[]}>>,
) => ({messages: {create}} as never);

describe('rewriteImportedDescription (#609 tranche 2)', () => {
  test('rewrites the description in different words via the AI pass', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({content: [{type: 'text', text: REWRITTEN}]});
    const result = await rewriteImportedDescription(recipe, makeClient(create));
    expect(result).toBe(REWRITTEN);
    expect(result).not.toBe(recipe.description);
    // The pass is asked for the dish only, with the source prose as input.
    // (mock is typed with a zero-arg signature, so its recorded calls
    // need widening before the request argument can be read.)
    const firstCall = (
      create.mock.calls as unknown as [
        {system: string; messages: {content: string}[]},
        unknown,
      ][]
    )[0];
    if (!firstCall) {
      throw new Error('expected the rewrite pass to be called');
    }
    const request = firstCall[0];
    expect(request.system).toContain('describing the dish itself');
    expect(request.messages[0]?.content).toContain('grandmother');
  });

  test('drops the description when the rewrite returns a refusal (#1058)', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({
        content: [
          {
            type: 'text',
            text: 'I cannot rewrite this as it does not contain a recipe description to work with.',
          },
        ],
      });
    await expect(
      rewriteImportedDescription(recipe, makeClient(create)),
    ).resolves.toBeNull();
  });

  test('drops the description when the rewrite pass fails', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockRejectedValue(new Error('provider unavailable'));
    await expect(
      rewriteImportedDescription(recipe, makeClient(create)),
    ).resolves.toBeNull();
  });

  test('drops the description when the pass returns a non-text block', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({content: [{type: 'thinking', text: ''}]});
    await expect(
      rewriteImportedDescription(recipe, makeClient(create)),
    ).resolves.toBeNull();
  });

  test('propagates a provider failure when the caller has aborted', async () => {
    const controller = new AbortController();
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockImplementation(() => {
        controller.abort();
        return Promise.reject(new Error('aborted mid-flight'));
      });
    await expect(
      rewriteImportedDescription(recipe, makeClient(create), controller.signal),
    ).rejects.toThrow('aborted mid-flight');
  });

  test('drops the description when the rewrite comes back empty', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({content: [{type: 'text', text: '  '}]});
    await expect(
      rewriteImportedDescription(recipe, makeClient(create)),
    ).resolves.toBeNull();
  });

  test('drops the description when the pass echoes the source prose verbatim', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({
        content: [{type: 'text', text: recipe.description ?? ''}],
      });
    await expect(
      rewriteImportedDescription(recipe, makeClient(create)),
    ).resolves.toBeNull();
  });

  test('returns null without a provider call when there is no description', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({content: [{type: 'text', text: REWRITTEN}]});
    await expect(
      rewriteImportedDescription(
        {...recipe, description: null},
        makeClient(create),
      ),
    ).resolves.toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});

describe('cleanImportedRecipeDescription (#609 tranche 2)', () => {
  test('saves the rewritten description and leaves structured fields untouched', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({content: [{type: 'text', text: REWRITTEN}]});
    const cleaned = await cleanImportedRecipeDescription(
      recipe,
      makeClient(create),
    );
    expect(cleaned.description).toBe(REWRITTEN);
    // Ingredients and functional steps are facts: never rewritten.
    expect(cleaned.ingredients).toEqual(recipe.ingredients);
    expect(cleaned.instructions).toEqual(recipe.instructions);
    expect(cleaned.title).toBe(recipe.title);
  });

  test('drops the description (null) when the rewrite pass fails', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockRejectedValue(new Error('provider unavailable'));
    const cleaned = await cleanImportedRecipeDescription(
      recipe,
      makeClient(create),
    );
    expect(cleaned.description).toBeNull();
    expect(cleaned.ingredients).toEqual(recipe.ingredients);
  });

  test('passes a description-less recipe through with no provider call', async () => {
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({content: [{type: 'text', text: REWRITTEN}]});
    const cleaned = await cleanImportedRecipeDescription(
      {...recipe, description: null},
      makeClient(create),
    );
    expect(cleaned.description).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});
