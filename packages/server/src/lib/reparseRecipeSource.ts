/**
 * Reparse a recipe's source URL (#1083 repair step 1).
 *
 * The repair pass's first move for an imported recipe is to re-run the
 * import extraction for its source URL: the original extraction may
 * simply have dropped an ingredient or a step, and recovered data is
 * the TRUE data — it wins over AI completion. This is the same
 * extraction the URL import route runs (schema.org first, Claude
 * text-parse fallback over the page description/body), reduced to the
 * ingredient/step text the repair merge consumes.
 *
 * NEVER throws: a reparse that fails (fetch, parse, no recipe found)
 * returns null and the repair pass falls through to AI completion.
 */

import {load} from 'cheerio';

import {
  extractPageDescription,
} from './extractPageDescription.js';
import {parseSchemaOrg} from './parseSchemaOrg.js';
import {parseWithClaude} from './parseWithClaude.js';
import type {ReparsedRecipe} from './repairRecipe.js';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};
const BOT_REFUSAL_STATUSES = new Set([401, 403, 429]);

const fetchPage = async (url: string): Promise<string> => {
  const response = await fetch(url, {
    headers: {'User-Agent': 'EciperayBot/1.0'},
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return response.text();
  if (!BOT_REFUSAL_STATUSES.has(response.status)) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  await response.body?.cancel().catch(() => undefined);
  const retry = await fetch(url, {
    headers: BROWSER_HEADERS,
    signal: AbortSignal.timeout(10_000),
  });
  if (!retry.ok) {
    throw new Error(`Failed to fetch ${url}: ${retry.status}`);
  }
  return retry.text();
};

export const reparseRecipeSource = async (
  sourceUrl: string,
): Promise<ReparsedRecipe | null> => {
  try {
    const html = await fetchPage(sourceUrl);
    const $ = load(html);
    const schemaResult = parseSchemaOrg($);
    let parsed = schemaResult;
    if (!parsed) {
      const description = extractPageDescription($);
      const bodyText = $('body').text().replaceAll(/\s+/g, ' ').trim();
      const pageText = [description, bodyText].filter(Boolean).join('\n\n');
      if (!pageText) return null;
      parsed = await parseWithClaude(pageText, sourceUrl);
    }
    const ingredients = parsed.ingredients
      .filter(ingredient => (ingredient.kind ?? 'ingredient') !== 'heading')
      .map(ingredient => ingredient.name.trim())
      .filter(Boolean);
    const instructions = parsed.instructions
      .filter(instruction => (instruction.kind ?? 'step') === 'step')
      .map(instruction => instruction.body.trim())
      .filter(Boolean);
    if (ingredients.length === 0 && instructions.length === 0) return null;
    return {ingredients, instructions};
  } catch {
    return null;
  }
};
