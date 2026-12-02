import {
  IMPORT_REVIEW_PROVENANCE_OPTIONS,
  initialImportReviewProvenance,
  isSameProvenance,
  isServerDerivedProvenance,
  resolveImportReviewProvenance,
} from './importReviewProvenance.js';

describe('importReviewProvenance (#609)', () => {
  test('offers cookbook, website, and other types, each requiring a value', () => {
    expect(
      IMPORT_REVIEW_PROVENANCE_OPTIONS.map(option => option.id),
    ).toEqual(['cookbook', 'website', 'other']);
    expect(
      IMPORT_REVIEW_PROVENANCE_OPTIONS.every(
        option => option.requiresValue === true,
      ),
    ).toBe(true);
  });

  test('maps each type to its stored provenance source', () => {
    expect(
      resolveImportReviewProvenance({
        typeId: 'cookbook',
        value: '  The Weeknight Cookbook  ',
      }),
    ).toEqual({
      provenance: {
        source: 'import_cookbook_photo',
        detail: 'The Weeknight Cookbook',
      },
    });
    expect(
      resolveImportReviewProvenance({
        typeId: 'website',
        value: 'https://example.com/recipe',
      }),
    ).toEqual({
      provenance: {source: 'import_url', detail: 'https://example.com/recipe'},
    });
    expect(
      resolveImportReviewProvenance({typeId: 'other', value: 'Grandma'}),
    ).toEqual({provenance: {source: 'other', detail: 'Grandma'}});
  });

  test('rejects a missing type or value and a non-URL website value', () => {
    expect(
      resolveImportReviewProvenance({typeId: undefined, value: ''}),
    ).toHaveProperty('error');
    expect(
      resolveImportReviewProvenance({typeId: 'cookbook', value: '  '}),
    ).toHaveProperty('error');
    expect(
      resolveImportReviewProvenance({typeId: 'website', value: 'not a url'}),
    ).toHaveProperty('error');
    expect(
      resolveImportReviewProvenance({
        typeId: 'website',
        value: 'ftp://example.com/x',
      }),
    ).toHaveProperty('error');
  });

  test('derives the initial selection from the stored provenance', () => {
    expect(
      initialImportReviewProvenance({
        source: 'import_cookbook_photo',
        detail: 'Some Cookbook',
      }),
    ).toEqual({typeId: 'cookbook', value: 'Some Cookbook'});
    expect(
      initialImportReviewProvenance(
        {source: 'import_url', detail: null},
        'https://example.com/r',
      ),
    ).toEqual({typeId: 'website', value: 'https://example.com/r'});
    expect(
      initialImportReviewProvenance({source: 'import_text', detail: null}),
    ).toEqual({typeId: undefined, value: ''});
    expect(initialImportReviewProvenance(null)).toEqual({
      typeId: undefined,
      value: '',
    });
  });

  test('compares provenance records by source and detail', () => {
    expect(
      isSameProvenance(
        {source: 'other', detail: 'Grandma'},
        {source: 'other', detail: 'Grandma'},
      ),
    ).toBe(true);
    expect(
      isSameProvenance(
        {source: 'other', detail: 'Grandma'},
        {source: 'other', detail: 'Aunt'},
      ),
    ).toBe(false);
    expect(isSameProvenance({source: 'other', detail: 'Grandma'}, null)).toBe(
      false,
    );
  });

  test('creation-path-determined provenance needs no declaration', () => {
    expect(
      isServerDerivedProvenance({source: 'import_text', detail: null}),
    ).toBe(true);
    expect(
      isServerDerivedProvenance({source: 'ai_generated', detail: null}),
    ).toBe(true);
    expect(
      isServerDerivedProvenance({
        source: 'import_url',
        detail: 'https://example.com/r',
      }),
    ).toBe(false);
    expect(
      isServerDerivedProvenance({
        source: 'import_cookbook_photo',
        detail: null,
      }),
    ).toBe(false);
    expect(isServerDerivedProvenance(null)).toBe(false);
    // eslint-disable-next-line unicorn/no-useless-undefined -- pins that an absent (undefined) provenance record needs a declaration
    expect(isServerDerivedProvenance(undefined)).toBe(false);
  });
});
