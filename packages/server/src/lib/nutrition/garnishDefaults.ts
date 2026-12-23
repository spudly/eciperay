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

const ZEST_GRAMS = 2;
const ICING_GRAMS = 5;
const SPRINKLE_GRAMS = 2;
const CITRUS_SLICE_GRAMS = 7;
const GENERIC_GARNISH_GRAMS = 2;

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
 * Grams for a specific garnish kind named by the ingredient itself,
 * or null when the name names no known garnish kind. These kinds are
 * garnish-class on their own: zest, icing, and sprinkles have no
 * substantive use in a recipe, and a citrus slice/wedge served as a
 * line of its own is a garnish portion.
 */
const specificGarnishGrams = (name: string): number | null => {
  if (/\bzest\b/.test(name)) {
    return ZEST_GRAMS;
  }
  if (/\b(icing|frosting)\b/.test(name)) {
    return ICING_GRAMS;
  }
  if (/\bsprinkles?\b/.test(name)) {
    return SPRINKLE_GRAMS;
  }
  if (/\b(lemon|lime|orange|citrus)\b[^.]*\b(slice|wedge)s?\b/.test(name)) {
    return CITRUS_SLICE_GRAMS;
  }
  return null;
};

/**
 * The standard garnish amount for a quantity-less line, or null when
 * the line is not garnish-class and must stay quantity-less. A known
 * garnish kind in the name qualifies on its own; any other line
 * qualifies only when its notes say it is for garnish/decoration,
 * and then takes its kind's amount or the generic small garnish.
 */
export const garnishDefaultGrams = (
  name: string,
  notes?: string | null,
): number | null => {
  const normalizedName = normalizeText(name);
  const normalizedNotes = normalizeText(notes);
  if (hasToTasteMarker(normalizedName, normalizedNotes)) {
    return null;
  }
  const specific = specificGarnishGrams(normalizedName);
  if (specific !== null) {
    return specific;
  }
  if (hasGarnishNote(normalizedNotes)) {
    return GENERIC_GARNISH_GRAMS;
  }
  return null;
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
): GarnishDefault | null => {
  if (ingredient.quantity !== null) {
    return null;
  }
  if (ingredient.kind === 'heading' || ingredient.kind === 'recipe') {
    return null;
  }
  const grams = garnishDefaultGrams(ingredient.name, ingredient.notes);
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
): T => {
  const garnishDefault = garnishDefaultForIngredient(ingredient);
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
