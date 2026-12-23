import {
  EMPTY_REFERENCE_WEIGHTS,
  type ReferenceWeights,
} from './referenceWeights.js';

/**
 * Default quantities for quantity-less garnish ingredients (#1384).
 *
 * Imports regularly produce garnish/decoration lines with no quantity
 * at all — nothing to compute nutrition from, so they were silently
 * uncounted (the frosted blueberry loaf's "white writing icing" and
 * "lemon zest", both quantity null with notes "for decoration").
 * A garnish is decorative by definition, so a small standard amount
 * is a safe assumption; a substantive ingredient missing its amount
 * is not, and inventing one would fabricate nutrition. Only the
 * narrow garnish class below gets a default, and every default is
 * marked as assumed so it stays distinguishable from a stated
 * quantity.
 *
 * The amounts themselves are NOT in code (Stephen, 2026-12-22: no
 * hardcoded per-food weights/default quantities): they live in the
 * DB reference-weight store (#1382) under kind 'garnish', seeded by
 * migration 047, keyed by the garnish class this module classifies
 * a line into. Code decides WHICH class a line is; the store says
 * how much that class weighs. A class with no store entry gets no
 * default — the line stays quantity-less rather than receiving an
 * amount invented in code.
 */

export type GarnishDefault = {
  /** Quantity to store/use for the line, in `unit`. */
  quantity: number;
  unit: 'g';
  /** The same amount as grams — what the nutrition sum consumes. */
  grams: number;
};

/** Note appended wherever a default is assigned, marking it assumed. */
export const ASSUMED_GARNISH_QUANTITY_NOTE =
  'assumed quantity (garnish default)';

const normalizeText = (text: string | null | undefined): string =>
  (text ?? '').toLowerCase();

/**
 * "To taste" lines are quantity-less by design (#1384 acceptance):
 * the cook seasons at the table, so no default — garnish or not.
 */
const hasToTasteMarker = (name: string, notes: string): boolean =>
  /\bto taste\b/.test(name) || /\bto taste\b/.test(notes);

/** Notes that say outright the line is decoration, not substance. */
const hasGarnishNote = (notes: string): boolean =>
  /\b(garnish|garnishing|decoration|decorative|for serving)\b/.test(notes) ||
  /\bto garnish\b/.test(notes);

/**
 * The garnish class named by the ingredient itself, or null when
 * the name names no known garnish class. These classes are
 * garnish-class on their own: zest, icing, and sprinkles have no
 * substantive use in a recipe, and a citrus slice/wedge served as a
 * line of its own is a garnish portion. The returned key is the
 * lookup key into the DB store's 'garnish' kind — the grams for the
 * class are data, not code.
 */
const specificGarnishKey = (name: string): string | null => {
  if (/\bzest\b/.test(name)) {
    return 'zest';
  }
  if (/\b(icing|frosting)\b/.test(name)) {
    return 'icing';
  }
  if (/\bsprinkles?\b/.test(name)) {
    return 'sprinkles';
  }
  if (/\b(lemon|lime|orange|citrus)\b[^.]*\b(slice|wedge)s?\b/.test(name)) {
    return 'citrus slice';
  }
  return null;
};

/** Store key for the generic garnish class (notes say garnish). */
const GENERIC_GARNISH_KEY = 'garnish';

/**
 * The store key for a quantity-less line's garnish class, or null
 * when the line is not garnish-class. A known garnish kind in the
 * name qualifies on its own; any other line qualifies only when
 * its notes say it is for garnish/decoration. Callers that need to
 * know whether a line COULD take a default before loading the
 * store use this; the grams themselves come from the store.
 */
export const garnishDefaultKey = (
  name: string,
  notes?: string | null,
): string | null => {
  const normalizedName = normalizeText(name);
  const normalizedNotes = normalizeText(notes);
  if (hasToTasteMarker(normalizedName, normalizedNotes)) {
    return null;
  }
  const specific = specificGarnishKey(normalizedName);
  if (specific !== null) {
    return specific;
  }
  if (hasGarnishNote(normalizedNotes)) {
    return GENERIC_GARNISH_KEY;
  }
  return null;
};

/**
 * The standard garnish amount for a quantity-less line, from the
 * DB reference-weight store, or null when the line is not
 * garnish-class or the store has no entry for its class.
 */
export const garnishDefaultGrams = (
  name: string,
  notes?: string | null,
  referenceWeights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
): number | null => {
  const key = garnishDefaultKey(name, notes);
  if (key === null) {
    return null;
  }
  return referenceWeights.garnish[key] ?? null;
};

export type GarnishIngredientLike = {
  name: string;
  quantity: number | null;
  unit?: string | null;
  notes?: string | null;
  kind?: string | null;
};

/**
 * The default to assign a line, or null when it already carries a
 * quantity, is not an ingredient row, or is not garnish-class.
 */
export const garnishDefaultForIngredient = (
  ingredient: GarnishIngredientLike,
  referenceWeights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
): GarnishDefault | null => {
  if (ingredient.quantity !== null) {
    return null;
  }
  if (ingredient.kind === 'heading' || ingredient.kind === 'recipe') {
    return null;
  }
  const grams = garnishDefaultGrams(
    ingredient.name,
    ingredient.notes,
    referenceWeights,
  );
  if (grams === null) {
    return null;
  }
  return {quantity: grams, unit: 'g', grams};
};

/**
 * Import/normalization pass (#1384): a quantity-less garnish line
 * leaves with its standard default quantity in grams and a note
 * marking the quantity as assumed; every other line is returned
 * unchanged.
 */
export const applyGarnishDefaultQuantity = <
  T extends GarnishIngredientLike,
>(
  ingredient: T,
  referenceWeights: ReferenceWeights = EMPTY_REFERENCE_WEIGHTS,
): T => {
  const garnishDefault = garnishDefaultForIngredient(
    ingredient,
    referenceWeights,
  );
  if (!garnishDefault) {
    return ingredient;
  }
  const notes = ingredient.notes
    ? `${ingredient.notes}; ${ASSUMED_GARNISH_QUANTITY_NOTE}`
    : ASSUMED_GARNISH_QUANTITY_NOTE;
  return {
    ...ingredient,
    quantity: garnishDefault.quantity,
    unit: garnishDefault.unit,
    notes,
  };
};
