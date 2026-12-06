import {recipeAttribution} from './recipeAttribution.js';

describe('recipeAttribution (#609)', () => {
  test('maps a URL import to a linked source-name attribution', () => {
    expect(
      recipeAttribution({
        source: 'import_url',
        detail: 'https://www.example-kitchen.com/recipes/tuscan-chicken',
      }),
    ).toEqual({
      label: 'Recipe from example-kitchen.com',
      href: 'https://www.example-kitchen.com/recipes/tuscan-chicken',
    });
  });

  test('credits the captured source author alongside the source link (#900)', () => {
    expect(
      recipeAttribution({
        source: 'import_url',
        detail: 'https://www.juliasalbum.com/recipes/pasta',
        author: 'Julia',
      }),
    ).toEqual({
      label: 'Recipe from juliasalbum.com by Julia',
      href: 'https://www.juliasalbum.com/recipes/pasta',
    });
  });

  test('maps a cookbook photo import to a text-only attribution', () => {
    expect(
      recipeAttribution({
        source: 'import_cookbook_photo',
        detail: 'The Weeknight Cookbook by A. Cook',
      }),
    ).toEqual({label: 'From The Weeknight Cookbook by A. Cook'});
  });

  test('maps an other import with an identified source to text-only', () => {
    expect(
      recipeAttribution({source: 'other', detail: 'Grandma’s recipe box'}),
    ).toEqual({label: 'From Grandma’s recipe box'});
  });

  test('returns undefined when there is no provenance to attribute', () => {
    expect(recipeAttribution(null)).toBeUndefined();
    // eslint-disable-next-line unicorn/no-useless-undefined -- pins that an absent (undefined) provenance record yields no attribution
    expect(recipeAttribution(undefined)).toBeUndefined();
    expect(
      recipeAttribution({source: 'original', detail: null}),
    ).toBeUndefined();
    expect(
      recipeAttribution({source: 'ai_generated', detail: null}),
    ).toBeUndefined();
    expect(
      recipeAttribution({source: 'shared_clone', detail: null}),
    ).toBeUndefined();
    expect(
      recipeAttribution({source: 'import_text', detail: null}),
    ).toBeUndefined();
    expect(
      recipeAttribution({source: 'import_bulk', detail: null}),
    ).toBeUndefined();
  });

  test('returns undefined for imports whose detail is missing or unusable', () => {
    expect(
      recipeAttribution({source: 'import_url', detail: null}),
    ).toBeUndefined();
    expect(
      recipeAttribution({source: 'import_url', detail: 'not a url'}),
    ).toBeUndefined();
    expect(
      recipeAttribution({source: 'import_url', detail: 'ftp://example.com/x'}),
    ).toBeUndefined();
    expect(
      recipeAttribution({source: 'import_cookbook_photo', detail: '  '}),
    ).toBeUndefined();
    expect(recipeAttribution({source: 'other', detail: null})).toBeUndefined();
  });
});

describe('recipeAttribution URL with no usable host (#779 coverage)', () => {
  test('a URL whose host is only the www. prefix yields no attribution', () => {
    expect(
      recipeAttribution({source: 'import_url', detail: 'https://www./x'}),
    ).toBeUndefined();
  });
});
