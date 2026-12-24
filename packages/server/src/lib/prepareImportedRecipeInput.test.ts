import {jest} from '@jest/globals';
import type {RecipeImport} from '@eciperay/types';

import {createMockQuery} from '../test/mockQuery.js';
import {makeQueryResult} from '../test/fixtures/queryResult.js';

import {prepareImportedRecipeInput} from './prepareImportedRecipeInput.js';

const recipe: RecipeImport = {
  title: 'Soup',
  description: null,
  servings: 4,
  prepTimeMin: null,
  cookTimeMin: null,
  totalTimeMin: null,
  sourceUrl: null,
  ingredients: [
    {
      sortOrder: 0,
      name: 'broth',
      quantity: 1,
      unit: 'L',
      notes: null,
      isOptional: false,
    },
  ],
  instructions: [{stepNumber: 1, body: 'Simmer'}],
};

describe('prepareImportedRecipeInput', () => {
  test('fetches tags and includes selected tag ids in recipe input', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {id: 'tag-dinner', name: 'Dinner'},
        {id: 'tag-quick', name: 'Quick'},
      ]),
    );
    const client = {
      messages: {
        create: jest
          .fn<() => Promise<{content: {type: string; text: string}[]}>>()
          .mockResolvedValue({
            content: [{type: 'text', text: JSON.stringify(['Dinner'])}],
          }),
      },
    };
    const input = await prepareImportedRecipeInput({
      recipe,
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: client as never,
    });
    expect(input.tagIds).toEqual(['tag-dinner']);
  });

  test('rewrites the description when cleanDescription is set (#609 tranche 2)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: 'tag-dinner', name: 'Dinner'}]),
    );
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      // First call: the description rewrite pass. Second: tag selection.
      .mockResolvedValueOnce({
        content: [{type: 'text', text: 'A rich, slow-simmered tomato pasta.'}],
      })
      .mockResolvedValueOnce({
        content: [{type: 'text', text: JSON.stringify(['Dinner'])}],
      });
    const input = await prepareImportedRecipeInput({
      recipe: {
        ...recipe,
        description:
          'My grandmother made this every Sunday after church for the whole neighborhood.',
      },
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: {messages: {create}} as never,
      cleanDescription: true,
    });
    expect(input.description).toBe('A rich, slow-simmered tomato pasta.');
    expect(input.tagIds).toEqual(['tag-dinner']);
    expect(create).toHaveBeenCalledTimes(2);
  });

  test('drops the description when the rewrite fails and cleanDescription is set (#609 tranche 2)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: 'tag-dinner', name: 'Dinner'}]),
    );
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      // First call (rewrite) fails; the fallback drops the description
      // rather than saving verbatim source prose. Tag selection still runs.
      .mockRejectedValueOnce(new Error('provider unavailable'))
      .mockResolvedValueOnce({
        content: [{type: 'text', text: JSON.stringify(['Dinner'])}],
      });
    const input = await prepareImportedRecipeInput({
      recipe: {
        ...recipe,
        description:
          'My grandmother made this every Sunday after church for the whole neighborhood.',
      },
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: {messages: {create}} as never,
      cleanDescription: true,
    });
    expect(input.description).toBeNull();
    expect(input.tagIds).toEqual(['tag-dinner']);
  });

  test('leaves the description untouched when cleanDescription is not set', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: 'tag-dinner', name: 'Dinner'}]),
    );
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({
        content: [{type: 'text', text: JSON.stringify(['Dinner'])}],
      });
    const input = await prepareImportedRecipeInput({
      recipe: {...recipe, description: "The user's own words."},
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: {messages: {create}} as never,
    });
    expect(input.description).toBe("The user's own words.");
    // Only the tag-selection call happened — no rewrite pass.
    expect(create).toHaveBeenCalledTimes(1);
  });

  test('forwards an active signal to the provider request via tag selection', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: 'tag-dinner', name: 'Dinner'}]),
    );
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({
        content: [{type: 'text', text: JSON.stringify(['Dinner'])}],
      });
    const signal = new AbortController().signal;
    const input = await prepareImportedRecipeInput({
      recipe,
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: {messages: {create}} as never,
      signal,
    });
    expect(input.tagIds).toEqual(['tag-dinner']);
    expect(create).toHaveBeenCalledTimes(1);
    // The active signal lets the request run: this exercises forwarding
    // into selectTagIdsForRecipe (not the post-query abort guard), and
    // the provider request must receive that same signal in its request
    // options ({signal} is the established request shape).
    const firstCall = create.mock.calls[0] as unknown as [
      unknown,
      {signal?: AbortSignal} | undefined,
    ];
    expect(firstCall[1]).toEqual({signal});
  });

  test('attaches source-declared tags deterministically and reports dropped names (#898)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {id: 'tag-dinner', name: 'Dinner'},
        {id: 'tag-italian', name: 'Italian'},
        {id: 'tag-quick', name: 'Quick'},
      ]),
    );
    const client = {
      messages: {
        create: jest
          .fn<() => Promise<{content: {type: string; text: string}[]}>>()
          .mockResolvedValue({
            content: [{type: 'text', text: JSON.stringify(['Quick'])}],
          }),
      },
    };
    const dropped: string[][] = [];
    const input = await prepareImportedRecipeInput({
      recipe: {
        ...recipe,
        sourceTagNames: ['Dinner', 'Italian', 'weeknight'],
      },
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: client as never,
      onDroppedSourceTagNames: names => dropped.push(names),
    });
    expect(input.tagIds).toEqual(['tag-dinner', 'tag-italian', 'tag-quick']);
    expect(dropped).toEqual([['weeknight']]);
  });

  test('matches source tag names case-insensitively and dedupes against AI picks (#898)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([
        {id: 'tag-dinner', name: 'Dinner'},
        {id: 'tag-quick', name: 'Quick'},
      ]),
    );
    const client = {
      messages: {
        create: jest
          .fn<() => Promise<{content: {type: string; text: string}[]}>>()
          .mockResolvedValue({
            content: [
              {type: 'text', text: JSON.stringify(['Dinner', 'Quick'])},
            ],
          }),
      },
    };
    const dropped: string[][] = [];
    const input = await prepareImportedRecipeInput({
      recipe: {...recipe, sourceTagNames: ['dinner']},
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: client as never,
      onDroppedSourceTagNames: names => dropped.push(names),
    });
    expect(input.tagIds).toEqual(['tag-dinner', 'tag-quick']);
    expect(dropped).toEqual([]);
  });

  test('passes referenceWeights through so quantity-less garnish lines get their default at import (#1384)', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: 'tag-dinner', name: 'Dinner'}]),
    );
    const client = {
      messages: {
        create: jest
          .fn<() => Promise<{content: {type: string; text: string}[]}>>()
          .mockResolvedValue({
            content: [{type: 'text', text: JSON.stringify(['Dinner'])}],
          }),
      },
    };
    const input = await prepareImportedRecipeInput({
      recipe: {
        ...recipe,
        ingredients: [
          {
            sortOrder: 0,
            name: 'lemon zest',
            quantity: null,
            unit: null,
            notes: 'for decoration',
            isOptional: false,
          },
          {
            sortOrder: 1,
            name: 'flour',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
        ],
      },
      userId: 'user-uuid-1',
      queryFn: mockQuery,
      client: client as never,
      options: {
        referenceWeights: {
          count: {},
          whole: {},
          part: {},
          serving: {},
          garnish: {zest: 2},
        },
      },
    });
    expect(input.ingredients[0]).toMatchObject({quantity: 2, unit: 'g'});
    expect(input.ingredients[0]?.notes).toContain(
      'assumed quantity (garnish default)',
    );
    // A substantive quantity-less line stays quantity-less.
    expect(input.ingredients[1]?.quantity).toBeNull();
  });

  test('does not start tag selection when the signal aborted during the tag query', async () => {
    const mockQuery = createMockQuery();
    mockQuery.mockResolvedValueOnce(
      makeQueryResult([{id: 'tag-dinner', name: 'Dinner'}]),
    );
    const create = jest
      .fn<() => Promise<{content: {type: string; text: string}[]}>>()
      .mockResolvedValue({
        content: [{type: 'text', text: JSON.stringify(['Dinner'])}],
      });
    await expect(
      prepareImportedRecipeInput({
        recipe,
        userId: 'user-uuid-1',
        queryFn: mockQuery,
        client: {messages: {create}} as never,
        signal: AbortSignal.abort(),
      }),
    ).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
  });
});
