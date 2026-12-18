import {jest} from '@jest/globals';

/**
 * Coverage for the #1083 repair reparse step (#1285 tranche 2): the
 * fetch fallbacks (bot-refusal retry with browser headers, hard
 * failure, network failure) and the extraction fallbacks
 * (schema.org first, Claude over page text second, null when the
 * page yields nothing usable). The parsers are mocked; fetch is
 * stubbed — no network.
 */

const mockParseSchemaOrg = jest.fn<() => unknown>();
const mockParseWithClaude = jest.fn<() => Promise<unknown>>();
const mockExtractPageDescription = jest.fn<() => string | null>();

jest.unstable_mockModule('./parseSchemaOrg.js', () => ({
  parseSchemaOrg: mockParseSchemaOrg,
}));
jest.unstable_mockModule('./parseWithClaude.js', () => ({
  parseWithClaude: mockParseWithClaude,
}));
jest.unstable_mockModule('./extractPageDescription.js', () => ({
  extractPageDescription: mockExtractPageDescription,
}));

const {reparseRecipeSource} = await import('./reparseRecipeSource.js');

const originalFetch = globalThis.fetch;

const okResponse = (html: string) => ({
  ok: true,
  status: 200,
  text: () => Promise.resolve(html),
  body: null,
});

const refusalResponse = (status: number) => ({
  ok: false,
  status,
  text: () => Promise.resolve(''),
  body: {cancel: () => Promise.resolve()},
});

const schemaRecipe = {
  ingredients: [
    {name: ' pasta ', kind: 'ingredient'},
    {name: 'Sauce ingredients', kind: 'heading'},
    {name: '   ', kind: 'ingredient'},
    {name: 'tomatoes'},
  ],
  instructions: [
    {body: ' Boil the pasta. ', kind: 'step'},
    {body: 'Ingredients', kind: 'heading'},
    {body: '  ', kind: 'step'},
    {body: 'Pour the sauce over the pasta.'},
  ],
};

beforeEach(() => {
  mockExtractPageDescription.mockReturnValue(null);
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});

describe('reparseRecipeSource (#1285)', () => {
  it('returns the schema.org extraction, dropping headings and blanks', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue(okResponse('<html><body>recipe</body></html>'));
    mockParseSchemaOrg.mockReturnValue(schemaRecipe);
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toEqual({
      ingredients: ['pasta', 'tomatoes'],
      instructions: ['Boil the pasta.', 'Pour the sauce over the pasta.'],
    });
    expect(mockParseWithClaude).not.toHaveBeenCalled();
  });

  it('retries with browser headers after a bot-refusal status', async () => {
    const fetchMock = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValueOnce(refusalResponse(403))
      .mockResolvedValueOnce(okResponse('<html><body>recipe</body></html>'));
    globalThis.fetch = fetchMock;
    mockParseSchemaOrg.mockReturnValue(schemaRecipe);
    const result = await reparseRecipeSource('https://example.com/recipe');
    expect(result?.ingredients).toEqual(['pasta', 'tomatoes']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retryInit = fetchMock.mock.calls[1]?.[1] as {
      headers: Record<string, string>;
    };
    expect(retryInit.headers['User-Agent']).toContain('Mozilla');
  });

  it('returns null when the retry after a bot refusal also fails', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValueOnce(refusalResponse(429))
      .mockResolvedValueOnce(refusalResponse(503));
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toBeNull();
  });

  it('returns null on a hard fetch failure without retrying', async () => {
    const fetchMock = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue(refusalResponse(500));
    globalThis.fetch = fetchMock;
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null when fetch itself rejects', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<unknown>>()
      .mockRejectedValue(new Error('network down'));
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toBeNull();
  });

  it('falls back to Claude over the description and body text', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue(
        okResponse('<html><body><p>Boil the pasta in salted water.</p></body></html>'),
      );
    mockParseSchemaOrg.mockReturnValue(null);
    mockExtractPageDescription.mockReturnValue('A weeknight pasta.');
    mockParseWithClaude.mockResolvedValue({
      ingredients: [{name: 'pasta'}],
      instructions: [{body: 'Boil the pasta.'}],
    });
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toEqual({
      ingredients: ['pasta'],
      instructions: ['Boil the pasta.'],
    });
    expect(mockParseWithClaude).toHaveBeenCalledWith(
      expect.stringContaining('A weeknight pasta.'),
      'https://example.com/recipe',
    );
  });

  it('returns null when the page has no usable text for Claude', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue(okResponse('<html><body>   </body></html>'));
    mockParseSchemaOrg.mockReturnValue(null);
    mockExtractPageDescription.mockReturnValue(null);
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toBeNull();
    expect(mockParseWithClaude).not.toHaveBeenCalled();
  });

  it('returns null when the extraction yields no ingredients or steps', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue(okResponse('<html><body>recipe</body></html>'));
    mockParseSchemaOrg.mockReturnValue({ingredients: [], instructions: []});
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toBeNull();
  });

  it('returns null when the Claude fallback throws', async () => {
    globalThis.fetch = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValue(
        okResponse('<html><body><p>Some recipe text here.</p></body></html>'),
      );
    mockParseSchemaOrg.mockReturnValue(null);
    mockParseWithClaude.mockRejectedValue(new Error('claude down'));
    await expect(
      reparseRecipeSource('https://example.com/recipe'),
    ).resolves.toBeNull();
  });
});
