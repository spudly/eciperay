import {
  RecipeProvenanceError,
  defaultVisibilityForProvenance,
  deriveRecipeProvenance,
  resolveExplicitProvenance,
} from './recipeProvenance.js';

describe('deriveRecipeProvenance (#609)', () => {
  test('maps creation paths to provenance sources', () => {
    expect(deriveRecipeProvenance('manual', {sourceUrl: null})).toEqual({
      source: 'original',
      detail: null,
    });
    expect(deriveRecipeProvenance('ai', {sourceUrl: null})).toEqual({
      source: 'ai_generated',
      detail: null,
    });
    expect(deriveRecipeProvenance('import_bulk', {sourceUrl: null})).toEqual({
      source: 'import_bulk',
      detail: null,
    });
  });

  test('URL imports record the source URL as detail', () => {
    expect(
      deriveRecipeProvenance('import_url', {
        sourceUrl: 'https://example.com/recipe',
      }),
    ).toEqual({source: 'import_url', detail: 'https://example.com/recipe'});
  });

  test('text imports with a source URL match URL-import provenance (#1056)', () => {
    expect(
      deriveRecipeProvenance('import_text', {
        sourceUrl: 'https://example.com/recipe',
      }),
    ).toEqual({source: 'import_url', detail: 'https://example.com/recipe'});
    expect(() =>
      deriveRecipeProvenance('import_text', {sourceUrl: 'ftp://example.com/x'}),
    ).toThrow(RecipeProvenanceError);
  });

  test('bare text imports keep import_text provenance (#1056)', () => {
    expect(deriveRecipeProvenance('import_text', {sourceUrl: null})).toEqual({
      source: 'import_text',
      detail: null,
    });
  });

  test('URL imports without a source URL are rejected', () => {
    expect(() =>
      deriveRecipeProvenance('import_url', {sourceUrl: null}),
    ).toThrow(RecipeProvenanceError);
  });

  test('website provenance detail must be a valid http(s) URL', () => {
    expect(() =>
      deriveRecipeProvenance('import_url', {sourceUrl: 'not a url'}),
    ).toThrow(RecipeProvenanceError);
    expect(() =>
      deriveRecipeProvenance('import_url', {sourceUrl: 'ftp://example.com/x'}),
    ).toThrow(RecipeProvenanceError);
  });

  test('cookbook photo imports carry the cookbook identification', () => {
    expect(
      deriveRecipeProvenance('import_image', {sourceUrl: null}, 'Joy of Cooking'),
    ).toEqual({source: 'import_cookbook_photo', detail: 'Joy of Cooking'});
  });
});

describe('resolveExplicitProvenance (#609 tranche 3)', () => {
  test('only the source type is required; detail is optional', () => {
    expect(
      resolveExplicitProvenance(
        {source: 'original', detail: null},
        {sourceUrl: null},
      ),
    ).toEqual({source: 'original', detail: null, author: null});
    expect(
      resolveExplicitProvenance(
        {source: 'import_url', detail: null},
        {sourceUrl: null},
      ),
    ).toEqual({source: 'import_url', detail: null, author: null});
  });

  test('a URL import detail falls back to the recipe sourceUrl', () => {
    expect(
      resolveExplicitProvenance(
        {source: 'import_url', detail: null},
        {sourceUrl: 'https://example.com/recipe'},
      ),
    ).toEqual({
      source: 'import_url',
      detail: 'https://example.com/recipe',
      author: null,
    });
  });

  test('a supplied website detail must be a valid http(s) URL', () => {
    expect(() =>
      resolveExplicitProvenance(
        {source: 'import_url', detail: 'not a url'},
        {sourceUrl: null},
      ),
    ).toThrow(RecipeProvenanceError);
    expect(() =>
      resolveExplicitProvenance(
        {source: 'import_url', detail: 'ftp://example.com/x'},
        {sourceUrl: null},
      ),
    ).toThrow(RecipeProvenanceError);
  });

  test('cookbook and other details are trimmed free text', () => {
    expect(
      resolveExplicitProvenance(
        {source: 'import_cookbook_photo', detail: '  Joy of Cooking  '},
        {sourceUrl: null},
      ),
    ).toEqual({
      source: 'import_cookbook_photo',
      detail: 'Joy of Cooking',
      author: null,
    });
    expect(
      resolveExplicitProvenance(
        {source: 'other', detail: '   '},
        {sourceUrl: null},
      ),
    ).toEqual({source: 'other', detail: null, author: null});
  });

  test('a supplied source author is trimmed; a blank one becomes null', () => {
    expect(
      resolveExplicitProvenance(
        {source: 'import_url', detail: null, author: '  Julia Child  '},
        {sourceUrl: 'https://example.com/recipe'},
      ),
    ).toEqual({
      source: 'import_url',
      detail: 'https://example.com/recipe',
      author: 'Julia Child',
    });
    expect(
      resolveExplicitProvenance(
        {source: 'original', detail: null, author: '   '},
        {sourceUrl: null},
      ),
    ).toEqual({source: 'original', detail: null, author: null});
  });

  test('other sources carry no detail, mirroring the derived path', () => {
    expect(
      resolveExplicitProvenance(
        {source: 'ai_generated', detail: 'ignored'},
        {sourceUrl: null},
      ),
    ).toEqual({source: 'ai_generated', detail: null, author: null});
  });
});

describe('defaultVisibilityForProvenance (#609)', () => {
  test('new recipes are public by default for every creation source', () => {
    for (const source of [
      'original',
      'ai_generated',
      'import_url',
      'import_cookbook_photo',
      'import_text',
      'import_bulk',
    ] as const) {
      expect(defaultVisibilityForProvenance({source, detail: null})).toBe(
        'public',
      );
    }
  });

  test('an explicit unknown provenance stays private by default (#831, #845)', () => {
    expect(
      defaultVisibilityForProvenance({source: 'unknown', detail: null}),
    ).toBe('private');
  });

  test('clones and unattributed other stay private', () => {
    expect(
      defaultVisibilityForProvenance({source: 'shared_clone', detail: null}),
    ).toBe('private');
    expect(
      defaultVisibilityForProvenance({source: 'other', detail: null}),
    ).toBe('private');
    expect(
      defaultVisibilityForProvenance({source: 'other', detail: 'Family card'}),
    ).toBe('public');
  });
});
