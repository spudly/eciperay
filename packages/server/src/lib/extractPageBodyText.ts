import type {CheerioAPI} from 'cheerio';
import {load} from 'cheerio';

import {IMPORT_TEXT_PLAIN_MAX} from './schemas.js';

/**
 * Body-text fallback for URL imports (#1222).
 *
 * A large class of smaller food blogs publishes recipes as ordinary
 * post text only: no schema.org Recipe for parseSchemaOrg to read, no
 * recipe-card plugin markup, and no usable recipe text in the meta
 * description either (the #873 description fallback's sources). The
 * complete recipe — title, ingredients, method — sits in the page
 * body, but the raw body text buries it: navigation, headers, sidebars
 * and script/style payloads come first, and the text-to-recipe parser
 * reads only a bounded slice, so the recipe fell outside it and the
 * import 422'd (lilsipper.com, 2026-12-15).
 *
 * This module extracts the candidate recipe text from the fetched
 * page's main content: boilerplate elements (nav/header/footer/aside,
 * forms, scripts, styles) are stripped, the main article content is
 * preferred over the whole body, and block structure is preserved as
 * lines so ingredient lists and method steps stay separate for the
 * parser. The result is capped at IMPORT_TEXT_PLAIN_MAX — the same
 * length the text-import schema accepts for pasted recipe text — and
 * the route feeds it to parseWithClaude, the same parsing pipeline
 * the text-import route uses. Whether the extracted text actually
 * contains a recipe remains the parser's call, exactly as with pasted
 * text: a page whose body yields nothing here (or nothing the parser
 * can read) keeps the route's existing 422s.
 */

// Elements that never carry the page's recipe: site chrome, media and
// script payloads, and interactive controls. Removing them before any
// text is read is what keeps the recipe inside the parser's slice.
const NON_CONTENT_SELECTOR =
  'script, style, noscript, iframe, svg, img, nav, header, footer, aside, form, button, select, textarea, input, [role="navigation"], [role="banner"], [role="contentinfo"], [role="search"], [aria-hidden="true"]';

// Block-level elements whose boundaries become line breaks, so a
// heading, a paragraph, and each list item land on their own line.
const BLOCK_SELECTOR =
  'p, li, h1, h2, h3, h4, h5, h6, div, section, tr, blockquote, pre, dt, dd';

/**
 * The page's candidate recipe text from its main body content, or
 * null when the body carries no text at all once boilerplate is
 * stripped. Works on a copy of the document: the caller's Cheerio
 * instance (which the route still needs for the title and the
 * description sources) is never mutated.
 */
export const extractPageBodyText = ($: CheerioAPI): string | null => {
  const $page = load($.html());
  $page(NON_CONTENT_SELECTOR).remove();
  // The main article content wins over the whole body: post chrome
  // that survives the tag strip (comment sections, related-post lists)
  // lives outside it. Among several articles the longest carries the
  // post; a lone <main> is next best; otherwise the stripped body is
  // all the page offers.
  let $root: ReturnType<typeof $page> = $page('body');
  const $main = $page('main, [role="main"]').first();
  if ($main.length > 0) {
    $root = $main;
  }
  const $articles: Array<ReturnType<typeof $page>> = [];
  $page('article').each((_, element) => {
    $articles.push($page(element));
  });
  const $longestArticle = $articles.reduce<ReturnType<typeof $page> | null>(
    (longest, $article) =>
      longest === null || $article.text().length > longest.text().length
        ? $article
        : longest,
    null,
  );
  if ($longestArticle !== null) {
    $root = $longestArticle;
  }
  $root.find('br').replaceWith('\n');
  $root.find(BLOCK_SELECTOR).append('\n');
  const lines: string[] = [];
  for (const rawLine of $root.text().split('\n')) {
    const line = rawLine.replaceAll(/\s+/g, ' ').trim();
    // Consecutive duplicates are chrome the strip missed (a heading
    // repeated by its own link, a sticky title); a recipe line never
    // repeats back-to-back, so dropping them only costs noise.
    if (line && lines[lines.length - 1] !== line) {
      lines.push(line);
    }
  }
  if (lines.length === 0) {
    return null;
  }
  const text = lines.join('\n');
  return text.length > IMPORT_TEXT_PLAIN_MAX
    ? text.slice(0, IMPORT_TEXT_PLAIN_MAX)
    : text;
};
