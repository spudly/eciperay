/**
 * Quantity + unit -> grams for the #1051 deterministic calculation.
 *
 * Weight units convert exactly. Volume units use a water-density
 * fallback (1 ml = 1 g) — an approximation, but a deterministic one:
 * the same ingredient line always yields the same grams, and the
 * per-100g values it scales are the stored source values. Count
 * units (cloves, slices, pieces) resolve from the matched source
 * entry's own portion data when the caller supplies it (#1279:
 * USDA foodPortions / branded serving, OFF serving size, or the
 * stored AI portion fallback); with no portion match they fall to
 * the staple backstops (#1276 egg, #1354 whole fruits/vegetables),
 * and only a genuine miss returns null and the caller treats the
 * ingredient as non-contributing (surfaced as partial, per #1276)
 * rather than inventing a weight.
 */

import type {NutritionPortion} from './types.js';

const WEIGHT_TO_GRAMS: Record<string, number> = {
  g: 1,
  gram: 1,
  kg: 1000,
  kilogram: 1000,
  mg: 0.001,
  milligram: 0.001,
  oz: 28.349523125,
  ounce: 28.349523125,
  lb: 453.59237,
  pound: 453.59237,
};

const VOLUME_TO_GRAMS: Record<string, number> = {
  ml: 1,
  milliliter: 1,
  millilitre: 1,
  l: 1000,
  liter: 1000,
  litre: 1000,
  tsp: 5,
  teaspoon: 5,
  tbsp: 15,
  tbs: 15,
  tablespoon: 15,
  cup: 240,
  'fl oz': 29.5735,
  'fluid ounce': 29.5735,
  pint: 473.176,
  quart: 946.353,
  gallon: 3785.41,
};

const normalizeUnit = (unit: string): string => {
  const cleaned = unit.toLowerCase().trim().replace(/\./g, '');
  if (WEIGHT_TO_GRAMS[cleaned] !== undefined || VOLUME_TO_GRAMS[cleaned] !== undefined) {
    return cleaned;
  }
  return cleaned.endsWith('s') ? cleaned.slice(0, -1) : cleaned;
};

/**
 * Count-unit gram weights for items with a standard portion (#1276):
 * a large egg is 50 g (USDA reference portion). Without this, a line
 * like "1 egg" (quantity 1, no weight/volume unit) converted to null
 * grams and silently dropped out of the totals while the recipe still
 * reported 'ready' — the Sola French Toast case in #1276, where the
 * egg alone exceeds the stored recipe total. Kept as a staple
 * backstop under the #1279 layered resolution: source portions are
 * consulted first, and this applies only when they miss.
 */
const COUNT_UNIT_GRAMS: Record<string, number> = {
  egg: 50,
};

type WholeItemSize = 'small' | 'medium' | 'large';

type WholeItemGrams = {
  defaultGrams: number;
  sizes?: Partial<Record<WholeItemSize, number>>;
};

/**
 * Whole-item backstop for common fruits and vegetables (#1354):
 * grams for ONE whole item at its USDA reference portion, keyed by
 * the item's plain name. `defaultGrams` is the medium/reference
 * portion; `sizes` carries the reference portions for the size
 * qualifiers real recipes put in the name ("large onion"). Like
 * COUNT_UNIT_GRAMS this is a staple backstop under the #1279 layered
 * resolution: source portions are consulted first, and a name with
 * no entry here still returns null (partial) rather than inventing
 * a weight.
 */
const WHOLE_ITEM_GRAMS: Record<string, WholeItemGrams> = {
  apple: {defaultGrams: 182, sizes: {small: 149, medium: 182, large: 223}},
  avocado: {defaultGrams: 150, sizes: {small: 130, medium: 150, large: 200}},
  banana: {defaultGrams: 118, sizes: {small: 101, medium: 118, large: 136}},
  beet: {defaultGrams: 82},
  'bell pepper': {
    defaultGrams: 119,
    sizes: {medium: 119, large: 164},
  },
  // A single blueberry is ~1.5 g (#1382) — a small count item
  // recipes list by the piece, where this backstop is the only weight.
  blueberry: {defaultGrams: 1.5},
  cantaloupe: {defaultGrams: 552},
  carrot: {defaultGrams: 61, sizes: {medium: 61, large: 72}},
  clementine: {defaultGrams: 74},
  // A sandwich cookie (Oreo / Golden Oreo) is ~11 g (#1382).
  cookie: {defaultGrams: 11},
  corn: {defaultGrams: 90, sizes: {small: 73, medium: 90, large: 118}},
  cucumber: {defaultGrams: 301, sizes: {medium: 201, large: 301}},
  eggplant: {defaultGrams: 458},
  grapefruit: {
    defaultGrams: 246,
    sizes: {small: 200, medium: 246, large: 308},
  },
  'golden oreo': {defaultGrams: 11},
  kiwi: {defaultGrams: 69},
  kiwifruit: {defaultGrams: 69},
  lemon: {defaultGrams: 58, sizes: {medium: 58, large: 84}},
  lime: {defaultGrams: 67},
  mango: {defaultGrams: 336},
  nectarine: {defaultGrams: 142, sizes: {small: 129, medium: 142, large: 156}},
  onion: {defaultGrams: 110, sizes: {small: 70, medium: 110, large: 150}},
  oreo: {defaultGrams: 11},
  orange: {defaultGrams: 140, sizes: {small: 96, medium: 140, large: 184}},
  peach: {defaultGrams: 150, sizes: {small: 130, medium: 150, large: 175}},
  pear: {defaultGrams: 178, sizes: {small: 148, medium: 178, large: 230}},
  pepper: {defaultGrams: 119, sizes: {medium: 119, large: 164}},
  plum: {defaultGrams: 66},
  potato: {defaultGrams: 173, sizes: {small: 148, medium: 173, large: 299}},
  'sandwich cookie': {defaultGrams: 11},
  strawberry: {defaultGrams: 12, sizes: {medium: 12, large: 18}},
  'sweet potato': {
    defaultGrams: 130,
    sizes: {medium: 130, large: 180},
  },
  tangerine: {defaultGrams: 88},
  tomato: {defaultGrams: 123, sizes: {small: 91, medium: 123, large: 182}},
  zucchini: {defaultGrams: 196, sizes: {small: 118, medium: 196, large: 323}},
};

/**
 * Part-item backstop (#1382): grams for ONE named part of an item,
 * keyed by "<item> <part>". A lemon slice is ~7 g — it must not be
 * priced as a whole lemon (58 g), which is why this table is
 * consulted before the whole-item backstop. Like the other
 * backstops, source portions are consulted first.
 */
const PART_ITEM_GRAMS: Record<string, number> = {
  'lemon slice': 7,
};

const SIZE_WORDS: Record<string, WholeItemSize> = {
  small: 'small',
  medium: 'medium',
  med: 'medium',
  large: 'large',
  big: 'large',
};

/** Filler words that describe a whole item without naming it. */
const NAME_FILLER_WORDS = new Set([
  'whole',
  'fresh',
  'ripe',
  'raw',
  'organic',
]);

const singularizeWord = (word: string): string => {
  // "cookies" is cookie + s, not cooky: the -ies -> -y rule below is
  // for -y nouns (berries -> berry) and must not fire for it (#1382).
  if (word.endsWith('ookies')) {
    return word.slice(0, -1);
  }
  if (word.endsWith('ies') && word.length > 3) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith('oes')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  return word;
};

const nameTokens = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean)
    .map(singularizeWord);

const sizeFromTokens = (tokens: string[]): WholeItemSize | null => {
  for (const token of tokens) {
    const size = SIZE_WORDS[token];
    if (size) {
      return size;
    }
  }
  return null;
};

/**
 * Grams for ONE whole item named by a count line, or null when the
 * name carries no backstop entry. The name is matched by its longest
 * known phrase ("sweet potato" beats "potato"; "navel orange" finds
 * "orange"), and a size qualifier in the name or unit selects the
 * matching reference portion where the table carries sizes.
 */
const wholeItemGrams = (
  name: string | null | undefined,
  unit?: string | null,
): number | null => {
  if (!name) {
    return null;
  }
  const nameTokenList = nameTokens(name);
  const unitTokens = unit ? nameTokens(unit) : [];
  const size =
    sizeFromTokens(nameTokenList) ?? sizeFromTokens(unitTokens);
  const contentTokens = nameTokenList.filter(
    token => !NAME_FILLER_WORDS.has(token) && !SIZE_WORDS[token],
  );
  // Longest phrase wins; on a tie the later phrase (the head noun in
  // "navel orange" / "yellow onion") wins.
  for (const phraseLength of [2, 1]) {
    for (let start = contentTokens.length - phraseLength; start >= 0; start--) {
      const phrase = contentTokens
        .slice(start, start + phraseLength)
        .join(' ');
      const entry = WHOLE_ITEM_GRAMS[phrase];
      if (entry) {
        return (size ? entry.sizes?.[size] : undefined) ?? entry.defaultGrams;
      }
    }
  }
  return null;
};

/**
 * Grams for ONE named part item, or null when the name/unit pair
 * carries no part entry. The part may live in the name ("lemon
 * slice", unit-less or with unit "slice") or split across the name
 * and the unit ("lemon" + "slice").
 */
const partItemGrams = (
  name: string | null | undefined,
  unit?: string | null,
): number | null => {
  if (!name) {
    return null;
  }
  const namePhrase = nameTokens(name)
    .filter(token => !NAME_FILLER_WORDS.has(token) && !SIZE_WORDS[token])
    .join(' ');
  if (!namePhrase) {
    return null;
  }
  const candidates = [namePhrase];
  if (unit) {
    const unitPhrase = nameTokens(unit).join(' ');
    if (unitPhrase && !namePhrase.endsWith(unitPhrase)) {
      candidates.push(`${namePhrase} ${unitPhrase}`);
    }
  }
  for (const candidate of candidates) {
    const grams = PART_ITEM_GRAMS[candidate];
    if (grams !== undefined) {
      return grams;
    }
  }
  return null;
};

/** Backstop grams for one count item: egg table, then parts, then whole items. */
const countBackstopGrams = (
  name: string | null | undefined,
  unit?: string | null,
): number | null => {
  if (name) {
    const exact = COUNT_UNIT_GRAMS[normalizeUnit(name)];
    if (exact !== undefined) {
      return exact;
    }
  }
  return partItemGrams(name, unit) ?? wholeItemGrams(name, unit);
};

/** Units that describe a whole item rather than a part of one. */
const WHOLE_COUNT_UNITS = new Set([
  'whole',
  'piece',
  'each',
  'fruit',
  'item',
  'count',
]);

/**
 * Whole-item backstop for a line that carries a unit: only whole-item
 * units ("whole", "piece", or the item itself as the unit, as in
 * "2 oranges") may use it — a part unit ("slice", "wedge", "half")
 * must not be priced as a whole fruit.
 */
const wholeItemGramsForUnit = (
  name: string | null | undefined,
  unit: string,
): number | null => {
  const rawUnitPhrase = nameTokens(unit).join(' ');
  if (WHOLE_COUNT_UNITS.has(rawUnitPhrase)) {
    return wholeItemGrams(name, unit);
  }
  const unitPhrase = nameTokens(unit)
    .filter(token => !NAME_FILLER_WORDS.has(token) && !SIZE_WORDS[token])
    .join(' ');
  if (WHOLE_ITEM_GRAMS[unitPhrase]) {
    return wholeItemGrams(unit);
  }
  return null;
};

/**
 * Reduce a source portion label to the count-unit key it describes:
 * drop any parenthetical (it carries the gram weight or a size note,
 * not the unit), drop a leading amount ("1 slice" -> "slice"), and
 * singularize. Comma qualifiers ("slice, large") keep the head word.
 */
const portionLabelKey = (label: string): string => {
  const withoutParens = label.replace(/\([^)]*\)/g, ' ');
  const withoutAmount = withoutParens.replace(/^\s*\d+(?:\.\d+)?\s*/, '');
  // Split always returns at least one segment, so [0] is always a string.
  const head = withoutAmount.split(',')[0]!.trim();
  return head ? normalizeUnit(head) : '';
};

/**
 * Grams for ONE count unit from the source portions, or null when no
 * portion describes the line's unit. A portion whose label carries no
 * unit word at all (USDA egg portions are described by size alone,
 * e.g. "large") matches a unit-less line for the same ingredient
 * name only when it is the entry's sole portion.
 */
const portionGramsForUnit = (
  unitKey: string,
  portions: NutritionPortion[],
): number | null => {
  for (const portion of portions) {
    if (!Number.isFinite(portion.grams) || portion.grams <= 0) {
      continue;
    }
    if (portionLabelKey(portion.label) === unitKey && unitKey !== '') {
      return portion.grams;
    }
  }
  return null;
};

export type GramsResolution = {
  grams: number | null;
  /** True when the grams came from an AI-estimated portion (#1279). */
  usedAiPortion: boolean;
};

/**
 * Full layered resolution (#1279): exact weight/volume conversion,
 * then the matched entry's source portions, then the #1276 staple
 * backstop, else null. `portionsAreAiEstimate` marks portion lists
 * produced by the AI fallback so callers can flag the total.
 */
export const resolveIngredientGrams = (
  quantity: number | null,
  unit: string | null,
  name?: string | null,
  portions?: NutritionPortion[] | null,
  portionsAreAiEstimate?: boolean,
): GramsResolution => {
  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
    return {grams: null, usedAiPortion: false};
  }
  const list = portions ?? [];
  if (unit) {
    const key = normalizeUnit(unit);
    const factor = WEIGHT_TO_GRAMS[key] ?? VOLUME_TO_GRAMS[key];
    if (factor !== undefined) {
      return {grams: quantity * factor, usedAiPortion: false};
    }
    const fromPortion = portionGramsForUnit(key, list);
    if (fromPortion !== null) {
      return {
        grams: quantity * fromPortion,
        usedAiPortion: portionsAreAiEstimate === true,
      };
    }
    // A count unit can also be the ingredient name itself ("2 eggs"),
    // and a whole-item line may carry its item only in the name
    // ("1 whole Navel orange" with unit "whole", #1354).
    const countWeight =
      COUNT_UNIT_GRAMS[key] ??
      (name ? COUNT_UNIT_GRAMS[normalizeUnit(name)] : undefined) ??
      partItemGrams(name, unit) ??
      wholeItemGramsForUnit(name, unit);
    return {
      grams: countWeight === undefined || countWeight === null
        ? null
        : quantity * countWeight,
      usedAiPortion: false,
    };
  }
  // Unit-less count line ("1 egg", "3 garlic"): a portion named for
  // the ingredient, or the entry's sole portion, describes it.
  if (name) {
    const nameKey = normalizeUnit(name);
    const fromPortion =
      portionGramsForUnit(nameKey, list) ??
      (list.length === 1 ? list[0]?.grams ?? null : null);
    if (fromPortion !== null && Number.isFinite(fromPortion) && fromPortion > 0) {
      return {
        grams: quantity * fromPortion,
        usedAiPortion: portionsAreAiEstimate === true,
      };
    }
    const countWeight = countBackstopGrams(name);
    if (countWeight !== null) {
      return {grams: quantity * countWeight, usedAiPortion: false};
    }
  }
  return {grams: null, usedAiPortion: false};
};

export const unitToGrams = (
  quantity: number | null,
  unit: string | null,
  name?: string | null,
  portions?: NutritionPortion[] | null,
  portionsAreAiEstimate?: boolean,
): number | null =>
  resolveIngredientGrams(quantity, unit, name, portions, portionsAreAiEstimate)
    .grams;
