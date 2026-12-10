/**
 * Recipe-content presence (#1058): a recipe has content when it carries
 * at least one real ingredient or at least one real instruction step.
 * Heading rows (#896) are section markers, not content — a heading-only
 * or fully empty extraction is the no-recipe case, not a recipe.
 */
type IngredientLike = {kind?: string | null; name?: string | null};
type InstructionLike = {kind?: string | null; body?: string | null};

export const hasIngredientContent = (
  ingredients: readonly IngredientLike[] | null | undefined,
): boolean =>
  (ingredients ?? []).some(
    ingredient =>
      (ingredient.kind ?? 'ingredient') === 'ingredient' &&
      (ingredient.name ?? '').trim().length > 0,
  );

export const hasInstructionContent = (
  instructions: readonly InstructionLike[] | null | undefined,
): boolean =>
  (instructions ?? []).some(
    instruction =>
      (instruction.kind ?? 'step') === 'step' &&
      (instruction.body ?? '').trim().length > 0,
  );

export const hasRecipeContent = (recipe: {
  ingredients?: readonly IngredientLike[] | null;
  instructions?: readonly InstructionLike[] | null;
}): boolean =>
  hasIngredientContent(recipe.ingredients) ||
  hasInstructionContent(recipe.instructions);

/** The #1058 empty case: no ingredients AND no instructions at all. */
export const hasNoRecipeContent = (recipe: {
  ingredients?: readonly IngredientLike[] | null;
  instructions?: readonly InstructionLike[] | null;
}): boolean =>
  !hasIngredientContent(recipe.ingredients) &&
  !hasInstructionContent(recipe.instructions);
