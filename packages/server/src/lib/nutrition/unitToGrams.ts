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
 * rather than inventing a weight. Serving-type units (scoop, packet,
 * and kin, #1383) resolve through the matched entry's serving
 * portion and a generic serving backstop before that miss.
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
  cantaloupe: {defaultGrams: 552},
  carrot: {defaultGrams: 61, sizes: {medium: 61, large: 72}},
  clementine: {defaultGrams: 74},
  corn: {defaultGrams: 90, sizes: {small: 73, medium: 90, large: 118}},
  cucumber: {defaultGrams: 301, sizes: {medium: 201, large: 301}},
  eggplant: {defaultGrams: 458},
  grapefruit: {
    defaultGrams: 246,
    sizes: {small: 200, medium: 246, large: 308},
  },
  kiwi: {defaultGrams: 69},
  kiwifruit: {defaultGrams: 69},
  lemon: {defaultGrams: 58, sizes: {medium: 58, large: 84}},
  lime: {defaultGrams: 67},
  mango: {defaultGrams: 336},
  nectarine: {defaultGrams: 142, sizes: {small: 129, medium: 142, large: 156}},
  onion: {defaultGrams: 110, sizes: {small: 70, medium: 110, large: 150}},
  orange: {defaultGrams: 140, sizes: {small: 96, medium: 140, large: 184}},
  peach: {defaultGrams: 150, sizes: {small: 130, medium: 150, large: 175}},
  pear: {defaultGrams: 178, sizes: {small: 148, medium: 178, large: 230}},
  pepper: {defaultGrams: 119, sizes: {medium: 119, large: 164}},
  plum: {defaultGrams: 66},
  potato: {defaultGrams: 173, sizes: {small: 148, medium: 173, large: 299}},
  strawberry: {defaultGrams: 12, sizes: {medium: 12, large: 18}},
  'sweet potato': {
    defaultGrams: 130,
    sizes: {medium: 130, large: 180},
  },
  tangerine: {defaultGrams: 88},
  tomato: {defaultGrams: 123, sizes: {small: 91, medium: 123, large: 182}},
  zucchini: {defaultGrams: 196, sizes: {small: 118, medium: 196, large: 323}},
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

/** Backstop grams for one count item: egg table, then whole items. */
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
  return wholeItemGrams(name, unit);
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
 * Units that ARE one labeled serving of a packaged product (#1383):
 * a scoop of protein powder, a packet of pudding mix, one single-
 * serve container. For these units the matched branded/label entry's
 * own serving portion is the resolution — the recipe's word for the
 * serving ("scoop", "packet") rarely matches the source's label for
 * that same serving ("serving", or OFF's bare-gram serving_size), so
 * an exact label match alone leaves the line uncounted.
 */
const SERVING_UNITS = new Set([
  'scoop',
  'packet',
  'sachet',
  'pouch',
  'package',
  'serving',
  'container',
]);

/**
 * Grams for ONE serving from the source portions, or null when the
 * entry defines no serving portion (#1383). A portion is the entry's
 * serving when its label names it "serving", when its label is a
 * bare gram weight (OFF serving_size "30 g" with a numeric serving
 * quantity — the label key reduces to the weight unit), or when it
 * is the entry's sole portion (that one portion is what a serving
 * of the product is, whatever the source calls it).
 */
const servingPortionGrams = (
  portions: NutritionPortion[],
): number | null => {
  const usable = portions.filter(
    portion => Number.isFinite(portion.grams) && portion.grams > 0,
  );
  for (const portion of usable) {
    const key = portionLabelKey(portion.label);
    if (key === 'serving' || key === 'g' || key === 'gram') {
      return portion.grams;
    }
  }
  // Length 1 means index 0 holds that one usable portion.
  return usable.length === 1 ? usable[0]!.grams : null;
};

/**
 * Generic serving backstop (#1383): grams for ONE serving-type unit
 * of a category staple whose label serving is well known, keyed by
 * ingredient name phrase then unit. A whey protein powder scoop is
 * ~30 g (the standard label serving: ~120 cal, ~24 g protein) — when
 * no specific product's serving portion matched above, scaling the
 * matched entry's per-100g values by this weight counts the line at
 * those label values. Like the egg/whole-item backstops this is a
 * staple weight, not an AI estimate: the per-100g values (and their
 * provenance flags) still come from the matched source row.
 */
const GENERIC_SERVING_GRAMS: Record<string, Record<string, number>> = {
  'protein powder': {scoop: 30},
  'whey protein': {scoop: 30},
};

/** Generic serving grams for a name + serving unit, longest phrase wins. */
const genericServingGrams = (
  name: string | null | undefined,
  unitKey: string,
): number | null => {
  if (!name) {
    return null;
  }
  const contentTokens = nameTokens(name).filter(
    token => !NAME_FILLER_WORDS.has(token) && !SIZE_WORDS[token],
  );
  for (const phraseLength of [2, 1]) {
    for (let start = contentTokens.length - phraseLength; start >= 0; start--) {
      const phrase = contentTokens
        .slice(start, start + phraseLength)
        .join(' ');
      const grams = GENERIC_SERVING_GRAMS[phrase]?.[unitKey];
      if (grams !== undefined) {
        return grams;
      }
    }
  }
  return null;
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
    // Serving-type units (#1383): the matched branded/label entry's
    // serving portion resolves the line even when the source labels
    // that serving differently than the recipe does; failing that,
    // the generic serving backstop counts category staples.
    if (SERVING_UNITS.has(key)) {
      const fromServing = servingPortionGrams(list);
      if (fromServing !== null) {
        return {
          grams: quantity * fromServing,
          usedAiPortion: portionsAreAiEstimate === true,
        };
      }
      const generic = genericServingGrams(name, key);
      if (generic !== null) {
        return {grams: quantity * generic, usedAiPortion: false};
      }
    }
    // A count unit can also be the ingredient name itself ("2 eggs"),
    // and a whole-item line may carry its item only in the name
    // ("1 whole Navel orange" with unit "whole", #1354).
    const countWeight =
      COUNT_UNIT_GRAMS[key] ??
      (name ? COUNT_UNIT_GRAMS[normalizeUnit(name)] : undefined) ??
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
