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
 * the DB reference-weight backstops (#1276 egg, #1354 whole
 * fruits/vegetables, #1382 — stored in the
 * `count_item_reference_weights` table and passed in by the caller;
 * see referenceWeights.ts), and only a genuine miss returns null
 * and the caller treats the ingredient as non-contributing
 * (surfaced as partial, per #1276) rather than inventing a weight.
 * Serving-type units (scoop, packet, and kin, #1383) resolve through
 * the matched entry's serving portion and a generic serving
 * backstop before that miss.
 */

import {
  EMPTY_REFERENCE_WEIGHTS,
  type ReferenceWeights,
} from './referenceWeights.js';
import type {NutritionPortion} from './types.js';

export type {ReferenceWeights} from './referenceWeights.js';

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

type WholeItemSize = 'small' | 'medium' | 'large';

/**
 * Whole-item entries come from the DB store (#1382): grams for ONE
 * whole item at its reference portion, keyed by the item's plain
 * name, with size qualifiers where the store carries them.
 */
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
  weights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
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
      const entry = weights.whole[phrase];
      if (entry) {
        return (size ? entry.sizes?.[size] : undefined) ?? entry.defaultGrams;
      }
    }
  }
  return null;
};

/**
 * Grams for ONE named part item from the DB store, or null when the
 * name/unit pair carries no part entry. The part may live in the
 * name ("lemon slice") or split across name + unit ("lemon" +
 * "slice"). Consulted before the whole-item store so a part is
 * never priced as the whole item (a lemon slice is ~7 g, not 58 g).
 */
const partItemGrams = (
  name: string | null | undefined,
  unit?: string | null,
  weights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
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
    const grams = weights.part[candidate];
    if (grams !== undefined) {
      return grams;
    }
  }
  return null;
};

/** Backstop grams for one count item: DB count store, parts, whole items. */
const countBackstopGrams = (
  name: string | null | undefined,
  unit?: string | null,
  weights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
): number | null => {
  if (name) {
    const exact = weights.count[normalizeUnit(name)];
    if (exact !== undefined) {
      return exact;
    }
  }
  return partItemGrams(name, unit, weights) ?? wholeItemGrams(name, unit, weights);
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
  weights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
): number | null => {
  const rawUnitPhrase = nameTokens(unit).join(' ');
  if (WHOLE_COUNT_UNITS.has(rawUnitPhrase)) {
    return wholeItemGrams(name, unit, weights);
  }
  const unitPhrase = nameTokens(unit)
    .filter(token => !NAME_FILLER_WORDS.has(token) && !SIZE_WORDS[token])
    .join(' ');
  if (weights.whole[unitPhrase]) {
    return wholeItemGrams(unit, undefined, weights);
  }
  const part = partItemGrams(name, unit, weights);
  if (part !== null) {
    return part;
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
 * of a category staple whose label serving is well known, read from
 * the DB reference-weight store (kind 'serving', seeded by
 * migration 046) — never hardcoded in code (Stephen, 2026-12-22:
 * weights/defaults live in the DB store seeded from code tables).
 * The store key is "<name phrase> <unit>" ("protein powder scoop").
 * When no specific product's serving portion matched above, scaling
 * the matched entry's per-100g values by this weight counts the line
 * at those label values. Like the egg/whole-item backstops this is a
 * staple weight, not an AI estimate: the per-100g values (and their
 * provenance flags) still come from the matched source row. With no
 * store entry (or no store loaded) the line stays uncounted.
 */
const genericServingGrams = (
  name: string | null | undefined,
  unitKey: string,
  weights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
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
      const grams = weights.serving[`${phrase} ${unitKey}`];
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
 * then the matched entry's source portions, then the DB reference-weight
 * backstop (#1382), else null. `portionsAreAiEstimate` marks portion lists
 * produced by the AI fallback so callers can flag the total.
 */
export const resolveIngredientGrams = (
  quantity: number | null,
  unit: string | null,
  name?: string | null,
  portions?: NutritionPortion[] | null,
  portionsAreAiEstimate?: boolean,
  referenceWeights?: ReferenceWeights,
): GramsResolution => {
  const weights = referenceWeights ?? EMPTY_REFERENCE_WEIGHTS;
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
      const generic = genericServingGrams(name, key, weights);
      if (generic !== null) {
        return {grams: quantity * generic, usedAiPortion: false};
      }
    }
    // A count unit can also be the ingredient name itself ("2 eggs"),
    // and a whole-item line may carry its item only in the name
    // ("1 whole Navel orange" with unit "whole", #1354).
    const countWeight =
      weights.count[key] ??
      (name ? weights.count[normalizeUnit(name)] : undefined) ??
      wholeItemGramsForUnit(name, unit, weights);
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
    const countWeight = countBackstopGrams(name, undefined, weights);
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
  referenceWeights?: ReferenceWeights,
): number | null =>
  resolveIngredientGrams(
    quantity,
    unit,
    name,
    portions,
    portionsAreAiEstimate,
    referenceWeights,
  ).grams;
