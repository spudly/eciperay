import type {CheerioAPI} from 'cheerio';

/**
 * Description-text fallback for URL imports (#873).
 *
 * Video pages (Facebook Reels, TikTok) carry no structured recipe data
 * at all — no JSON-LD / schema.org Recipe for parseSchemaOrg to read.
 * The recipe lives as plain text in the video description, which the
 * fetched page's raw HTML does contain: in the Open Graph / Twitter /
 * plain meta description tags, or inside the JSON blobs the page
 * embeds for its own hydration (TikTok's universal data carries the
 * video's `desc`; Facebook embeds the reel text the same way). The
 * rendered body text of those pages is script noise or an empty shell,
 * so the plain body-text fallback in importFromUrl never reached the
 * recipe. This module extracts that description text so the route can
 * feed it to the same text-to-recipe extraction (parseWithClaude) the
 * pasted-text import uses.
 */

// Below this length a description is a tagline or a share blurb, not
// recipe text: it cannot carry ingredients plus a method, so it does
// not count as a usable fallback source.
export const MIN_USABLE_DESCRIPTION_LENGTH = 40;

export const isUsableDescriptionText = (
  text: string | null | undefined,
): text is string =>
  typeof text === 'string' &&
  text.trim().length >= MIN_USABLE_DESCRIPTION_LENGTH;

/**
 * Thrown when a fetched page offers nothing to extract a recipe from:
 * no structured recipe, and no usable description or body text either.
 * The URL import route maps this to its specific 422 (#873) instead of
 * the generic no-recipe message, so the user learns the page itself
 * carried no recipe text rather than that parsing merely failed.
 */
export class NoUsableRecipeTextError extends Error {
  constructor() {
    super('No structured recipe data and no usable description text');
    this.name = 'NoUsableRecipeTextError';
  }
}

const normalizeText = (text: string): string =>
  text.replaceAll(/\s+/g, ' ').trim();

const metaDescription = ($: CheerioAPI): string | null => {
  const selectors = [
    'meta[property="og:description"]',
    'meta[name="twitter:description"]',
    'meta[name="description"]',
  ];
  for (const selector of selectors) {
    const content = $(selector).first().attr('content');
    if (content && normalizeText(content).length > 0) {
      return normalizeText(content);
    }
  }
  return null;
};

// Walk a parsed JSON blob collecting string values stored under the
// description keys the video platforms use (`desc` on TikTok's item
// struct, `description` elsewhere). Bounded so a multi-megabyte
// hydration payload cannot stall the import: only the first
// MAX_VISITED nodes are inspected.
const MAX_VISITED_NODES = 10_000;

const collectEmbeddedDescriptions = (
  value: unknown,
  candidates: string[],
  budget: {remaining: number},
): void => {
  if (value === null || typeof value !== 'object') {
    return;
  }
  /* c8 ignore next 3 -- the node budget is a safety bound for multi-megabyte hydration payloads; exhausting it needs a >10k-node blob */
  if (budget.remaining <= 0) {
    return;
  }
  budget.remaining -= 1;
  if (Array.isArray(value)) {
    for (const entry of value) {
      collectEmbeddedDescriptions(entry, candidates, budget);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (
      (key === 'desc' || key === 'description') &&
      typeof entry === 'string' &&
      normalizeText(entry).length > 0
    ) {
      candidates.push(normalizeText(entry));
    } else {
      collectEmbeddedDescriptions(entry, candidates, budget);
    }
  }
};

// Some embedded blobs are not pure JSON (they are assigned to a
// variable or wrapped in a larger script), so JSON.parse fails on the
// script as a whole. Fall back to scanning for "desc"/"description"
// string literals and decoding each as a JSON string.
const EMBEDDED_DESCRIPTION_PATTERN =
  /"(?:desc|description)"\s*:\s*"((?:\\.|[^"\\])*)"/g;

const embeddedDescriptions = ($: CheerioAPI): string[] => {
  const candidates: string[] = [];
  const budget = {remaining: MAX_VISITED_NODES};
  for (const el of $('script').toArray()) {
    // Cheerio .html() returns null only for detached nodes; these
    // scripts come from the parsed document, so it is always a string.
    const raw = $(el).html()!;
    if (!raw.includes('desc') && !raw.includes('description')) {
      continue;
    }
    let parsedJson = false;
    try {
      const json: unknown = JSON.parse(raw);
      collectEmbeddedDescriptions(json, candidates, budget);
      parsedJson = true;
    } catch {
      // Not a pure-JSON script; the literal scan below still applies.
    }
    if (!parsedJson) {
      for (const match of raw.matchAll(EMBEDDED_DESCRIPTION_PATTERN)) {
        const encoded = match[1];
        if (!encoded) {
          continue;
        }
        try {
          const decoded = JSON.parse(`"${encoded}"`) as string;
          if (normalizeText(decoded).length > 0) {
            candidates.push(normalizeText(decoded));
          }
        } catch {
          continue;
        }
      }
    }
  }
  return candidates;
};

/**
 * The best description text a page offers, or null when it offers none.
 * Meta descriptions win when usable (they are the page's own summary of
 * the video); otherwise the longest usable embedded description wins —
 * hydration blobs also carry short blurbs for related videos, and the
 * page's own recipe description is the substantial one.
 */
export const extractPageDescription = ($: CheerioAPI): string | null => {
  const meta = metaDescription($);
  if (isUsableDescriptionText(meta)) {
    return meta;
  }
  const embedded = embeddedDescriptions($).filter(isUsableDescriptionText);
  const longestEmbedded = embedded.reduce<string | null>(
    (longest, candidate) =>
      longest === null || candidate.length > longest.length
        ? candidate
        : longest,
    null,
  );
  if (longestEmbedded) {
    return longestEmbedded;
  }
  // No usable candidate anywhere: still return the meta text when the
  // page offered some — it is context for the parser, it just cannot
  // be the fallback's sole source (callers check usability).
  return meta;
};
