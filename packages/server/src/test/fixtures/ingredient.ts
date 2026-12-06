import type {Ingredient, IngredientInput} from '@eciperay/types';

export const makeIngredient = (
  overrides: Partial<Ingredient> = {},
): Ingredient => ({
  id: 'ingredient-uuid-1',
  recipeVersionId: 'version-uuid-1',
  sortOrder: 0,
  kind: 'ingredient',
  name: 'Flour',
  quantity: 2,
  unit: 'cups',
  notes: null,
  isOptional: false,
  ...overrides,
});

export const makeIngredientInput = (
  overrides: Partial<IngredientInput> = {},
): IngredientInput => ({
  sortOrder: 0,
  kind: 'ingredient',
  name: 'Flour',
  quantity: 2,
  unit: 'cups',
  notes: null,
  isOptional: false,
  ...overrides,
});
