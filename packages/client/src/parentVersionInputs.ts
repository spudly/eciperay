import type {
  IngredientInput,
  InstructionInput,
  RecipeVersionDetail,
} from '@eciperay/types';

import type {VersionScalarField} from './compareVersionToParent.js';

export const revertVersionScalar = (
  parent: RecipeVersionDetail,
  field: VersionScalarField,
): string | number | null => {
  switch (field) {
    case 'title': {
      return parent.title;
    }
    case 'description': {
      return parent.description;
    }
    case 'servings': {
      return parent.servings;
    }
    case 'prepTimeMin': {
      return parent.prepTimeMin;
    }
    case 'cookTimeMin': {
      return parent.cookTimeMin;
    }
    case 'imageUrl': {
      return parent.imageUrl;
    }
    case 'sourceUrl': {
      return parent.sourceUrl;
    }
  }
};

export const parentIngredientsInput = (
  parent: RecipeVersionDetail,
): IngredientInput[] =>
  parent.ingredients.map(ingredient => ({
    // Preserve the parent's ingredient IDs (#643) so the parent's
    // instruction references stay valid when the lists are reverted.
    id: ingredient.id,
    sortOrder: ingredient.sortOrder,
    kind: ingredient.kind,
    name: ingredient.name,
    quantity: ingredient.quantity,
    unit: ingredient.unit,
    notes: ingredient.notes,
    isOptional: ingredient.isOptional,
  }));

export const parentInstructionsInput = (
  parent: RecipeVersionDetail,
): InstructionInput[] =>
  parent.instructions.map(instruction => ({
    stepNumber: instruction.stepNumber,
    kind: instruction.kind,
    title: instruction.title,
    body: instruction.body,
    ingredientReferences: [...instruction.ingredientReferences],
  }));

export const parentTagIds = (parent: RecipeVersionDetail): string[] =>
  parent.tags.map(tag => tag.id);
