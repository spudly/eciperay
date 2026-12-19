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
 * stored AI portion fallback); with no portion match they return
 * null and the caller treats the ingredient as non-contributing
 * (surfaced as partial, per #1276) rather than inventing a weight.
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

/**
 * Reduce a source portion label to the count-unit key it describes:
 * drop any parenthetical (it carries the gram weight or a size note,
 * not the unit), drop a leading amount ("1 slice" -> "slice"), and
 * singularize. Comma qualifiers ("slice, large") keep the head word.
 */
const portionLabelKey = (label: string): string => {
  const withoutParens = label.replace(/\([^)]*\)/g, ' ');
  const withoutAmount = withoutParens.replace(/^\s*\d+(?:\.\d+)?\s*/, '');
  /* c8 ignore next -- split always returns at least one segment, so [0] is always a string */
  const head = (withoutAmount.split(',')[0] ?? '').trim();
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
    // A count unit can also be the ingredient name itself ("2 eggs").
    const countWeight =
      COUNT_UNIT_GRAMS[key] ??
      (name ? COUNT_UNIT_GRAMS[normalizeUnit(name)] : undefined);
    return {
      grams: countWeight === undefined ? null : quantity * countWeight,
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
    const countWeight = COUNT_UNIT_GRAMS[nameKey];
    if (countWeight !== undefined) {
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
