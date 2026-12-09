import {
  createFormRowKey,
  ingredientRowIdForKey,
  type FormIngredientRow,
  type FormInstructionRow,
} from '@eciperay/client';

type FormIngredient = FormIngredientRow & {quantity: number | string | null};

/**
 * Empty-row factories for the app recipe form (#671): these helpers were the
 * only live exports of the retired host SortableIngredientList /
 * SortableInstructionList components. Those lists rendered a host drag grip
 * inside the DS row views; under Stephen's 2026-11-26 boundary revision the
 * DS owns the grip visual, the live form renders rows through the DS list
 * views (which render the DS grip themselves), and the dead host lists were
 * deleted — the factories live here so the form keeps creating rows the
 * same way.
 */
export const createEmptyIngredientRow = (
  sortOrder: number,
): FormIngredient => {
  const key = createFormRowKey();
  return {
    key,
    // Stamp the row key as the ingredient's ID (#643) so steps can
    // link to a not-yet-saved ingredient and the references resolve
    // on save; undefined for non-UUID fallback keys.
    id: ingredientRowIdForKey(key),
    sortOrder,
    name: '',
    quantity: null,
    unit: null,
    notes: null,
    isOptional: false,
  };
};

export const createEmptyInstructionRow = (
  stepNumber: number,
): FormInstructionRow => ({
  key: createFormRowKey(),
  stepNumber,
  body: '',
  ingredientReferences: [],
});

/**
 * A new ingredient group heading row (#896): its text rides in
 * `name`, with quantity/unit/notes nulled, exactly like a stored
 * heading row. No link ID is stamped — headings are never linkable.
 */
export const createEmptyHeadingIngredientRow = (
  sortOrder: number,
): FormIngredient => ({
  key: createFormRowKey(),
  sortOrder,
  kind: 'heading',
  name: '',
  quantity: null,
  unit: null,
  notes: null,
  isOptional: false,
});

/** A new instruction section heading row (#896): text in `body`. */
export const createEmptyHeadingInstructionRow = (
  stepNumber: number,
): FormInstructionRow => ({
  key: createFormRowKey(),
  stepNumber,
  kind: 'heading',
  title: null,
  body: '',
  ingredientReferences: [],
});
