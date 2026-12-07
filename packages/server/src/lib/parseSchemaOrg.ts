import type {CheerioAPI} from 'cheerio';
import type {IngredientInput, RecipeImport} from '@eciperay/types';

import {
  parseIngredientAmount,
  parseIngredientText,
  splitPreparationQualifier,
} from './parseIngredientText.js';

type SchemaAuthor =
  | string
  | {'@type'?: string; 'name'?: string}
  | (string | {'@type'?: string; 'name'?: string})[];

type SchemaRecipe = {
  '@type': string;
  'name'?: string;
  'author'?: SchemaAuthor;
  'description'?: string;
  'recipeYield'?: string | number | (string | number)[];
  'prepTime'?: string;
  'cookTime'?: string;
  'totalTime'?: string;
  'recipeIngredient'?: string[];
  'recipeInstructions'?: SchemaInstruction[];
  'recipeCategory'?: string | string[];
  'recipeCuisine'?: string | string[];
  'keywords'?: string | string[];
  // Deliberately NOT declared (#609 tranche 2): the schema.org `image`
  // field names the source site's photograph, which is copyrighted and
  // must never be assigned to the imported recipe. Nothing in this
  // parser reads it, RecipeImport carries no source image, and
  // recipeImportToInput leaves imageUrl null — the user can add their
  // own photo later, and the auto-image flow supplies one meanwhile.
};

type ParsedYield = {servings: number; yieldText: string | null};

const DEFAULT_SERVINGS = 4;

const firstYieldCount = (text: string): number | null => {
  const match = /(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)/.exec(
    text,
  );
  if (!match) {
    return null;
  }
  if (match[1] !== undefined && match[2] !== undefined) {
    const denominator = Number(match[2]);
    return denominator > 0 ? Number(match[1]) / denominator : null;
  }
  const value = Number(match[3]);
  return Number.isFinite(value) && value > 0 ? value : null;
};

const parseRecipeYield = (
  raw: string | number | (string | number)[] | undefined,
): ParsedYield => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === null) {
    return {servings: DEFAULT_SERVINGS, yieldText: null};
  }
  if (typeof value === 'number') {
    return {
      servings:
        Number.isFinite(value) && value > 0
          ? Math.max(1, Math.round(value))
          : DEFAULT_SERVINGS,
      yieldText: null,
    };
  }
  const text = value.trim().replace(/\s+/g, ' ');
  if (!text) {
    return {servings: DEFAULT_SERVINGS, yieldText: null};
  }
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const count = Number(text);
    return {
      servings: count > 0 ? Math.max(1, Math.round(count)) : DEFAULT_SERVINGS,
      yieldText: null,
    };
  }
  const count = firstYieldCount(text);
  return {
    servings:
      count === null ? DEFAULT_SERVINGS : Math.max(1, Math.round(count)),
    yieldText: text,
  };
};

const parseDuration = (iso?: string): number | null => {
  if (!iso) {
    return null;
  }
  const match = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso);
  if (!match) {
    return null;
  }
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  return hours * 60 + minutes;
};

type SchemaInstruction =
  | string
  | {
      'text'?: string;
      'name'?: string;
      'itemListElement'?: SchemaInstruction[];
    };

// Publishers like NYT Cooking nest steps in HowToSection entries whose
// own text is empty and whose steps live in itemListElement — reading
// only the top-level text turned each section into one empty step row.
const flattenInstructionTexts = (entry: SchemaInstruction): string[] => {
  if (typeof entry === 'string') {
    return [entry];
  }
  if (entry.itemListElement) {
    return entry.itemListElement.flatMap(flattenInstructionTexts);
  }
  return [entry.text ?? entry.name ?? ''];
};

const toInstructions = (
  raw: SchemaInstruction[] | undefined,
): {stepNumber: number; body: string}[] =>
  (raw ?? [])
    .flatMap(flattenInstructionTexts)
    .map(body => body.trim())
    .filter(body => body.length > 0)
    .map((body, i) => ({stepNumber: i + 1, body}));

const toIngredient = (raw: string, i: number): IngredientInput => {
  const parsed = parseIngredientText(raw);
  return {
    sortOrder: i,
    name: parsed.name,
    quantity: parsed.quantity,
    unit: parsed.unit,
    notes: parsed.notes,
    isOptional: false,
  };
};

const normalizeForMatch = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

/**
 * Two ingredient names match only when they are exactly equal after
 * normalization — a prefix match (e.g. "milk" vs "milk chocolate") is not
 * identity evidence for selecting a WPRM card.
 */
const ingredientNamesMatch = (a: string, b: string): boolean => {
  const left = normalizeForMatch(a);
  const right = normalizeForMatch(b);
  if (!left || !right) {
    return false;
  }
  return left === right;
};

/**
 * WP Recipe Maker renders each ingredient as separate amount / unit / name /
 * notes spans, which is more faithful than the flat schema.org strings (it
 * keeps WPRM's own unit classification, e.g. "medium" or "handful"). When a
 * page carries that markup, prefer it over the JSON-LD ingredient strings.
 */
// Comparison-only normalization: split the trailing preparation
// qualifier off BOTH sides, regardless of notes. parseIngredientText
// keeps the qualifier in the name when its notes already carry a
// quantity range ("1-2 tbsp honey, divided" -> name "honey, divided",
// notes "1-2"), so comparing a rendered name split with null notes
// against the raw parsed name would reject a card that matches.
// Range-note preservation stays in the returned ingredients, below.
const comparisonName = (name: string): string =>
  splitPreparationQualifier(name, null).name;

const parseWprmIngredients = (
  $: CheerioAPI,
  recipe: SchemaRecipe,
): IngredientInput[] | null => {
  const expected = recipe.recipeIngredient;
  // A page can carry several WPRM cards (e.g. a sauce recipe embedded in a
  // post about another dish), and the first card is not necessarily the
  // JSON-LD recipe selected above. A card is used only when its identity
  // matches that recipe — by its rendered recipe name, or by a majority of
  // its ingredient names matching the selected recipe's parsed ingredient
  // names. When no card can be matched, fall back to the JSON-LD strings.
  const containers = $('.wprm-recipe-container').toArray();
  const cardItems = containers.length > 0
    ? containers.map(container =>
        $(container).find('.wprm-recipe-ingredient').toArray(),
      )
    : [$('.wprm-recipe-ingredient').toArray()];
  const expectedNames = (expected ?? []).map(raw =>
    comparisonName(parseIngredientText(raw).name),
  );
  let items: (typeof cardItems)[number] | null = null;
  for (const [index, candidate] of cardItems.entries()) {
    if (
      candidate.length === 0 ||
      (expected !== undefined && candidate.length !== expected.length)
    ) {
      continue;
    }
    if (expected === undefined || containers.length === 0) {
      items = candidate;
      break;
    }
    const container = containers[index];
    /* c8 ignore next 3 -- index is bounded by the containers array */
    const heading = container
      ? $(container).find('.wprm-recipe-name').first().text()
      : '';
    const headingMatches =
      !!recipe.name &&
      !!normalizeForMatch(heading) &&
      normalizeForMatch(heading) === normalizeForMatch(recipe.name);
    if (!headingMatches) {
      const matchingNames = candidate.filter((el, i) =>
        ingredientNamesMatch(
          comparisonName(
            $(el).find('.wprm-recipe-ingredient-name').first().text(),
          ),
          /* c8 ignore next -- candidate and expected lengths are equality-checked above */
          expectedNames[i] ?? '',
        ),
      ).length;
      if (matchingNames * 2 <= candidate.length) {
        continue;
      }
    }
    items = candidate;
    break;
  }
  if (!items) {
    return null;
  }
  const ingredients = items.map((el, i): IngredientInput => {
    const $el = $(el);
    const amountText = $el
      .find('.wprm-recipe-ingredient-amount')
      .first()
      .text()
      .trim();
    const amount = parseIngredientAmount(amountText);
    const unit = $el.find('.wprm-recipe-ingredient-unit').first().text().trim();
    const name = $el.find('.wprm-recipe-ingredient-name').first().text().trim();
    const wprmNotes = $el
      .find('.wprm-recipe-ingredient-notes')
      .first()
      .text()
      .trim()
      .replace(/^\((.*)\)$/s, '$1')
      .trim();
    // Combine what the amount span carries (a range, or text that does not
    // parse as an amount) with the WPRM notes instead of dropping one.
    const combinedNotes =
      [
        amount.notes ??
          (amount.quantity === null && amountText ? amountText : null),
        wprmNotes || null,
      ]
        .filter(Boolean)
        .join('; ') || null;
    // The returned ingredient gets the same qualifier split as the
    // JSON-LD path (#498): a trailing preparation qualifier moves from
    // the name into notes. Existing combined notes win, exactly as in
    // parseIngredientText (a range note keeps "honey, divided" whole).
    const split = splitPreparationQualifier(name, combinedNotes);
    return {
      sortOrder: i,
      name: split.name,
      quantity: amount.quantity,
      unit: unit ? unit.toLowerCase() : null,
      notes: split.notes,
      isOptional: false,
    };
  });
  if (ingredients.some(ingredient => !ingredient.name)) {
    return null;
  }
  return ingredients;
};

/**
 * The source author's name (#900): schema.org `author` arrives as a
 * plain string, a Person/Organization object with a `name`, or an
 * array of either. The first usable name wins; anything else (missing
 * name, blank string, unexpected shape) reads as no author.
 */
const parseAuthorName = (raw: SchemaAuthor | undefined): string | null => {
  const candidates = Array.isArray(raw) ? raw : [raw];
  for (const candidate of candidates) {
    const name =
      typeof candidate === 'string' ? candidate : candidate?.name;
    const trimmed = name?.trim().replace(/\s+/g, ' ');
    if (trimmed) {
      return trimmed;
    }
  }
  return null;
};

const MAX_SOURCE_TAG_NAMES = 10;

/**
 * Source classification (category, cuisine, keywords) becomes candidate
 * tag names for import preparation to resolve against the user's tags.
 * Category and cuisine come first because they are deliberate, structured
 * values; keywords are free text and often run to dozens of SEO phrases,
 * so the cap truncates them before it can crowd out the structured pair.
 * A keywords string follows the schema.org comma-separated convention,
 * while array elements are taken as whole values.
 */
const toSourceTagNames = (recipe: SchemaRecipe): string[] => {
  const raw: string[] = [];
  const pushField = (value: string | string[] | undefined) => {
    for (const entry of Array.isArray(value) ? value : [value]) {
      if (entry !== undefined) {
        raw.push(entry);
      }
    }
  };
  pushField(recipe.recipeCategory);
  pushField(recipe.recipeCuisine);
  if (typeof recipe.keywords === 'string') {
    raw.push(...recipe.keywords.split(','));
  } else {
    pushField(recipe.keywords);
  }
  const seen = new Set<string>();
  const names: string[] = [];
  for (const entry of raw) {
    const name = entry.trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      names.push(name);
    }
  }
  return names.slice(0, MAX_SOURCE_TAG_NAMES);
};

const toRecipeImport = (recipe: SchemaRecipe, $: CheerioAPI): RecipeImport => {
  const parsedYield = parseRecipeYield(recipe.recipeYield);
  return {
    title: recipe.name ?? 'Imported Recipe',
    // Structured fields only (#609 tranche 2): the page's headnote/intro
    // narrative is never read here — the only prose carried over is the
    // schema.org description, and the import pipeline's cleanup pass
    // (cleanImportedRecipeDescription, via prepareImportedRecipeInput)
    // rewrites it in different words or drops it before anything saves.
    description: recipe.description ?? null,
    servings: parsedYield.servings,
    yieldText: parsedYield.yieldText,
    prepTimeMin: parseDuration(recipe.prepTime ?? ''),
    cookTimeMin: parseDuration(recipe.cookTime ?? ''),
    totalTimeMin: parseDuration(recipe.totalTime ?? ''),
    sourceUrl: null,
    sourceAuthor: parseAuthorName(recipe.author),
    sourceTagNames: toSourceTagNames(recipe),
    ingredients:
      parseWprmIngredients($, recipe) ??
      (recipe.recipeIngredient ?? []).map(toIngredient),
    instructions: toInstructions(recipe.recipeInstructions),
  };
};

const findRecipeInJson = (raw: string): SchemaRecipe | null => {
  const json = JSON.parse(raw) as SchemaRecipe | {['@graph']?: SchemaRecipe[]};
  /* c8 ignore next 3 -- @graph with undefined value is an unusual edge case */
  const candidates: SchemaRecipe[] =
    '@graph' in json ? (json['@graph'] ?? []) : [json as SchemaRecipe];
  return candidates.find(c => c['@type'] === 'Recipe') ?? null;
};

export const parseSchemaOrg = ($: CheerioAPI): RecipeImport | null => {
  const scripts = $('script[type="application/ld+json"]').toArray();
  for (const el of scripts) {
    try {
      /* c8 ignore next -- cheerio .html() returns null only for detached nodes */
      const recipe = findRecipeInJson($(el).html() ?? '');
      if (recipe) {
        return toRecipeImport(recipe, $);
      }
    } catch {
      continue;
    }
  }
  return null;
};
