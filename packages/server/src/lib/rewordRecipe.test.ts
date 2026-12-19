import {jest} from '@jest/globals';
import type {RecipeImport} from '@eciperay/types';

import {tryRewordImportedRecipe} from './rewordRecipe.js';

const original: RecipeImport = {
  title: 'Pasta',
  description: 'A weeknight pasta.',
  servings: 4,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  sourceUrl: 'https://example.com/pasta',
  sourceAuthor: 'Example Cook',
  sourceTagNames: ['Dinner', 'Italian'],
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
  instructions: [{stepNumber: 1, body: 'Boil the pasta.'}],
};

const clientReturning = (payload: unknown) =>
  ({
    messages: {
      create: jest.fn<
        () => Promise<{content: {type: string; text: string}[]}>
      >().mockResolvedValue({
        content: [{type: 'text', text: JSON.stringify(payload)}],
      }),
    },
  }) as never;

const rewordedPayload = (overrides: Record<string, unknown> = {}) => ({
  title: 'Pasta',
  description: 'Freshly worded pasta description.',
  servings: 4,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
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
  instructions: [{stepNumber: 1, body: 'Cook the pasta in boiling water.'}],
  ...overrides,
});

describe('tryRewordImportedRecipe (#1285 tranche 9)', () => {
  test('treats a refusal dressed up as the title as a reword failure (#1058)', async () => {
    const result = await tryRewordImportedRecipe(
      original,
      clientReturning(
        rewordedPayload({
          title:
            'I cannot rewrite this as it does not contain a recipe description',
        }),
      ),
    );
    expect(result).toEqual({recipe: original, reworded: false});
  });

  test('treats a refusal description as a reword failure (#1058)', async () => {
    const result = await tryRewordImportedRecipe(
      original,
      clientReturning(
        rewordedPayload({
          description:
            'I cannot provide a rewritten description because no recipe content was provided to rewrite.',
        }),
      ),
    );
    expect(result).toEqual({recipe: original, reworded: false});
  });

  test('treats a content-less reword as a reword failure (#1058)', async () => {
    const result = await tryRewordImportedRecipe(
      original,
      clientReturning(
        rewordedPayload({
          ingredients: [],
          instructions: [{stepNumber: 1, body: ' '}],
        }),
      ),
    );
    expect(result).toEqual({recipe: original, reworded: false});
  });

  test('keeps the import source metadata on a successful reword', async () => {
    const result = await tryRewordImportedRecipe(
      original,
      clientReturning(rewordedPayload()),
    );
    expect(result.reworded).toBe(true);
    expect(result.recipe.title).toBe('Pasta');
    expect(result.recipe.instructions[0]?.body).toBe(
      'Cook the pasta in boiling water.',
    );
    expect(result.recipe.sourceUrl).toBe('https://example.com/pasta');
    expect(result.recipe.sourceAuthor).toBe('Example Cook');
    expect(result.recipe.sourceTagNames).toEqual(['Dinner', 'Italian']);
  });

  test('falls back to the original recipe when the provider fails', async () => {
    const client = {
      messages: {
        create: jest
          .fn<() => Promise<never>>()
          .mockRejectedValue(new Error('provider unavailable')),
      },
    } as never;
    const result = await tryRewordImportedRecipe(original, client);
    expect(result).toEqual({recipe: original, reworded: false});
  });
});
