/**
 * Quantity + unit -> grams for the #1051 deterministic calculation.
 *
 * Weight units convert exactly. Volume units use a water-density
 * fallback (1 ml = 1 g) — an approximation, but a deterministic one:
 * the same ingredient line always yields the same grams, and the
 * per-100g values it scales are the stored source values. Count
 * units (cloves, pieces, whole items) have no honest generic gram
 * weight without the source entry's portion data, so they return
 * null and the caller treats the ingredient as non-contributing
 * rather than inventing a weight.
 */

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
 * egg alone exceeds the stored recipe total. Only items with a
 * genuinely standard portion belong here; everything else still
 * returns null and is surfaced as partial instead of guessed.
 */
const COUNT_UNIT_GRAMS: Record<string, number> = {
  egg: 50,
};

export const unitToGrams = (
  quantity: number | null,
  unit: string | null,
  name?: string | null,
): number | null => {
  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
    return null;
  }
  if (!unit) {
    const countWeight = name ? COUNT_UNIT_GRAMS[normalizeUnit(name)] : undefined;
    return countWeight === undefined ? null : quantity * countWeight;
  }
  const key = normalizeUnit(unit);
  const factor = WEIGHT_TO_GRAMS[key] ?? VOLUME_TO_GRAMS[key];
  if (factor !== undefined) {
    return quantity * factor;
  }
  const countWeight =
    COUNT_UNIT_GRAMS[key] ??
    (name ? COUNT_UNIT_GRAMS[normalizeUnit(name)] : undefined);
  return countWeight === undefined ? null : quantity * countWeight;
};
