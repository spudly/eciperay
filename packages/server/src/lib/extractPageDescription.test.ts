import {load} from 'cheerio';

import {
  extractPageDescription,
  isUsableDescriptionText,
  MIN_USABLE_DESCRIPTION_LENGTH,
} from './extractPageDescription.js';

const RECIPE_DESCRIPTION =
  'Honey chicken stuffed sweet potatoes: stuff roasted sweet potatoes with shredded honey garlic chicken, top with cheese, and broil until bubbly.';

describe('extractPageDescription', () => {
  test('returns the og:description text (Facebook Reel shape)', () => {
    const $ = load(
      `<html><head><meta property="og:description" content="${RECIPE_DESCRIPTION}"></head><body></body></html>`,
    );
    expect(extractPageDescription($)).toBe(RECIPE_DESCRIPTION);
  });

  test('falls back to twitter:description, then the plain meta description', () => {
    const twitter = load(
      `<html><head><meta name="twitter:description" content="${RECIPE_DESCRIPTION}"></head></html>`,
    );
    expect(extractPageDescription(twitter)).toBe(RECIPE_DESCRIPTION);
    const plain = load(
      `<html><head><meta name="description" content="${RECIPE_DESCRIPTION}"></head></html>`,
    );
    expect(extractPageDescription(plain)).toBe(RECIPE_DESCRIPTION);
  });

  test('extracts the desc field from embedded JSON data (TikTok shape)', () => {
    const embedded = JSON.stringify({
      __DEFAULT_SCOPE__: {
        'webapp.video-detail': {
          itemInfo: {
            itemStruct: {
              desc: 'Just blend 4 hard boiled eggs, 2-3 Tbsp spicy brown mustard, 1/2 cup water, a splash of ACV, and a pinch of sea salt until smooth.',
            },
          },
        },
      },
    });
    const $ = load(
      `<html><head></head><body><script id="__UNIVERSAL_DATA__" type="application/json">${embedded}</script></body></html>`,
    );
    expect(extractPageDescription($)).toContain('4 hard boiled eggs');
  });

  test('extracts an escaped description literal from a non-JSON script', () => {
    const script = `window.__data = {"desc":"${RECIPE_DESCRIPTION.replaceAll('"', '\\"')}", "ok":true};`;
    const $ = load(
      `<html><body><script>${script}</script></body></html>`,
    );
    expect(extractPageDescription($)).toBe(RECIPE_DESCRIPTION);
  });

  test('prefers a usable embedded description over a short meta blurb', () => {
    const embedded = JSON.stringify({video: {description: RECIPE_DESCRIPTION}});
    const $ = load(
      `<html><head><meta property="og:description" content="Watch this video!"></head><body><script type="application/json">${embedded}</script></body></html>`,
    );
    expect(extractPageDescription($)).toBe(RECIPE_DESCRIPTION);
  });

  test('returns the short meta text when nothing usable exists', () => {
    const $ = load(
      '<html><head><meta property="og:description" content="Watch this video!"></head></html>',
    );
    const description = extractPageDescription($);
    expect(description).toBe('Watch this video!');
    expect(isUsableDescriptionText(description)).toBe(false);
  });

  test('returns null when the page carries no description at all', () => {
    const $ = load('<html><head><title>Video</title></head><body></body></html>');
    expect(extractPageDescription($)).toBeNull();
  });

  test('skips a meta tag without usable content and uses the next source', () => {
    const $ = load(
      `<html><head><meta property="og:description"><meta name="twitter:description" content="${RECIPE_DESCRIPTION}"></head></html>`,
    );
    expect(extractPageDescription($)).toBe(RECIPE_DESCRIPTION);
    const blank = load(
      '<html><head><meta property="og:description" content="   "></head></html>',
    );
    expect(extractPageDescription(blank)).toBeNull();
  });

  test('picks the longest embedded description among several candidates', () => {
    const short = 'A short but still usable description of a related video clip here.';
    const blob = JSON.stringify({
      related: [{desc: short}, {description: RECIPE_DESCRIPTION}],
      main: {desc: RECIPE_DESCRIPTION},
      other: {desc: short},
    });
    const $ = load(
      `<html><body><script type="application/json">${blob}</script><script>var marker = 1;</script></body></html>`,
    );
    expect(extractPageDescription($)).toBe(RECIPE_DESCRIPTION);
  });

  test('ignores non-string and blank embedded description values', () => {
    const blob = JSON.stringify({
      a: {desc: 42},
      b: {description: '   '},
      c: [{desc: RECIPE_DESCRIPTION}],
    });
    const $ = load(
      `<html><body><script type="application/json">${blob}</script></body></html>`,
    );
    expect(extractPageDescription($)).toBe(RECIPE_DESCRIPTION);
  });

  test('skips empty and undecodable description literals in non-JSON scripts', () => {
    const script = 'window.__a = {"desc":""}; window.__b = {"desc":"bad \\q escape that cannot decode as json"}; window.__c = {"desc":"   "};';
    const $ = load(`<html><body><script>${script}</script></body></html>`);
    expect(extractPageDescription($)).toBeNull();
  });
});

describe('isUsableDescriptionText', () => {
  test('requires at least the minimum length of real text', () => {
    expect(isUsableDescriptionText('x'.repeat(MIN_USABLE_DESCRIPTION_LENGTH))).toBe(
      true,
    );
    expect(
      isUsableDescriptionText('x'.repeat(MIN_USABLE_DESCRIPTION_LENGTH - 1)),
    ).toBe(false);
    expect(isUsableDescriptionText('   ')).toBe(false);
    expect(isUsableDescriptionText(null)).toBe(false);
    expect(isUsableDescriptionText(undefined)).toBe(false);
  });
});

describe('extractPageDescription embedded-script branches (#1285 tranche 9)', () => {
  test('skips external scripts while scanning embedded descriptions', () => {
    const blob = JSON.stringify({
      data: {desc: 'A bright weeknight soup with lemon, herbs, and a squeeze of citrus to finish.'},
    });
    const $ = load(
      '<html><head>' +
        '<script src="https://example.com/embed.js"></script>' +
        `<script type="application/json">${blob}</script>` +
        '</head><body></body></html>',
    );
    expect(extractPageDescription($)).toBe(
      'A bright weeknight soup with lemon, herbs, and a squeeze of citrus to finish.',
    );
  });
});
