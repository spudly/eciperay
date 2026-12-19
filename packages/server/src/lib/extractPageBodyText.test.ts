import {load} from 'cheerio';

import {extractPageBodyText} from './extractPageBodyText.js';
import {IMPORT_TEXT_PLAIN_MAX} from './schemas.js';

describe('extractPageBodyText', () => {
  test('extracts the article text with block boundaries as lines', () => {
    const $ = load(
      `<html><body><article>
<h1>Cauliflower Fudge</h1>
<p>A two-ingredient dessert.</p>
<ul><li>1 head cauliflower</li><li>1 cup chocolate chips</li></ul>
<p>Steam the cauliflower, then blend with the melted chocolate.</p>
</article></body></html>`,
    );
    expect(extractPageBodyText($)).toBe(
      'Cauliflower Fudge\nA two-ingredient dessert.\n1 head cauliflower\n1 cup chocolate chips\nSteam the cauliflower, then blend with the melted chocolate.',
    );
  });

  test('keeps the first article when a later article is shorter (#1285 tranche 6)', () => {
    const $ = load(
      `<html><body>
<article><p>The longest article carries the full recipe body text here.</p></article>
<article><p>Short.</p></article>
</body></html>`,
    );
    expect(extractPageBodyText($)).toBe(
      'The longest article carries the full recipe body text here.',
    );
  });

  test('strips site chrome and script/style payloads', () => {
    const $ = load(
      `<html><head><style>.nav { color: red; }</style></head><body>
<header><p>Site Header Marker</p></header>
<nav><p>Nav Marker</p></nav>
<main><p>The recipe lives here with enough text to be the page content.</p></main>
<aside><p>Sidebar Marker</p></aside>
<footer><p>Footer Marker</p></footer>
<script>var scriptMarker = "Script Marker";</script>
<form><p>Form Marker</p></form>
</body></html>`,
    );
    const text = extractPageBodyText($);
    expect(text).toBe(
      'The recipe lives here with enough text to be the page content.',
    );
    expect(text).not.toContain('Marker');
  });

  test('prefers the longest article over the body and over shorter articles', () => {
    const $ = load(
      `<html><body>
<p>Body intro text that is not inside any article element at all.</p>
<article><p>Short teaser.</p></article>
<article><p>The full post body with the recipe text in it, ingredients and method included here.</p></article>
</body></html>`,
    );
    expect(extractPageBodyText($)).toBe(
      'The full post body with the recipe text in it, ingredients and method included here.',
    );
  });

  test('uses main content when the page has no article', () => {
    const $ = load(
      `<html><body>
<div><p>Teaser outside main.</p></div>
<main><p>Main content paragraph carrying the recipe text for the page.</p></main>
</body></html>`,
    );
    expect(extractPageBodyText($)).toBe(
      'Main content paragraph carrying the recipe text for the page.',
    );
  });

  test('uses role="main" content when the page has no article or main element', () => {
    const $ = load(
      `<html><body>
<div><p>Teaser outside the main region.</p></div>
<div role="main"><p>Region content paragraph carrying the recipe text.</p></div>
</body></html>`,
    );
    expect(extractPageBodyText($)).toBe(
      'Region content paragraph carrying the recipe text.',
    );
  });

  test('falls back to the stripped body when there is no article or main', () => {
    const $ = load(
      '<html><body><p>Just a recipe page with no schema.</p></body></html>',
    );
    expect(extractPageBodyText($)).toBe('Just a recipe page with no schema.');
  });

  test('returns null when the body is only boilerplate and scripts', () => {
    const $ = load(
      `<html><body>
<header><nav><p>Home Recipes About</p></nav></header>
<script>window.__data = {"desc":"not body text"};</script>
<footer><p>Copyright nobody</p></footer>
</body></html>`,
    );
    expect(extractPageBodyText($)).toBeNull();
  });

  test('returns null for an empty body', () => {
    const $ = load('<html><head></head><body></body></html>');
    expect(extractPageBodyText($)).toBeNull();
  });

  test('turns line breaks into lines and drops consecutive duplicate lines', () => {
    const $ = load(
      `<html><body><article>
<h1>Repeated Title</h1>
<p>Repeated Title</p>
<p>First line<br>Second line</p>
<p>Repeated Title</p>
</article></body></html>`,
    );
    expect(extractPageBodyText($)).toBe(
      'Repeated Title\nFirst line\nSecond line\nRepeated Title',
    );
  });

  test('caps the extracted text at the text-import plain-text maximum', () => {
    const longLine = 'recipe word '.repeat(20_000).trim();
    const $ = load(`<html><body><article><p>${longLine}</p></article></body></html>`);
    const text = extractPageBodyText($);
    expect(text).toHaveLength(IMPORT_TEXT_PLAIN_MAX);
    expect(text?.startsWith('recipe word')).toBe(true);
  });

  test('does not mutate the caller document', () => {
    const html =
      '<html><body><nav><p>Nav Marker</p></nav><article><p>Article text here.</p></article></body></html>';
    const $ = load(html);
    expect(extractPageBodyText($)).toBe('Article text here.');
    expect($('body').text()).toContain('Nav Marker');
    expect($('article').length).toBe(1);
  });
});
