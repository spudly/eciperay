import type {Ingredient} from '@eciperay/types';

export type ComponentIngredientLike = Pick<
  Ingredient,
  'id' | 'sortOrder' | 'name' | 'quantity' | 'unit' | 'notes' | 'isOptional'
> & {
  kind?: string | null;
  componentRecipeId?: string | null;
};

export type ComponentRecipeLike = {
  id: string;
  title?: string | null;
  servings: number;
  ingredients: readonly ComponentIngredientLike[];
};

/**
 * Resolves a component recipe id to the component's current active
 * version, or null/undefined when it is deleted or inaccessible to the
 * reader — expansion turns that into a placeholder row, never an error,
 * so a private component never leaks through a public parent.
 */
export type ComponentRecipeResolver = (
  componentRecipeId: string,
) => ComponentRecipeLike | null | undefined;

/** Provenance of a line expanded out of a component recipe. */
export type ComponentProvenance = {
  recipeId: string;
  title: string;
  referenceServings: number;
};

type ExpandedLineBase = {
  id: string;
  sortOrder: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  isOptional: boolean;
  componentRecipeId: string | null;
  /** The component this line came from, or null for the parent's own rows. */
  viaComponent: ComponentProvenance | null;
};

export type ExpandedIngredientLine = ExpandedLineBase & {
  kind: 'ingredient' | 'heading';
};

export type ComponentUnavailableLine = ExpandedLineBase & {
  kind: 'component-unavailable';
  quantity: null;
  unit: null;
  /** Why the placeholder stands in: missing, cycle, or the depth cap. */
  reason: 'missing' | 'cycle' | 'depth';
};

export type ExpandedComponentLine =
  ExpandedIngredientLine | ComponentUnavailableLine;
