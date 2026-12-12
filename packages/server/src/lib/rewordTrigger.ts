/**
 * Trigger condition for the consolidated collective-mention /
 * linking / reword check (#1081, Stephen's decision 2026-12-10):
 * the check runs when a recipe is created or edited AND its
 * instructions or ingredients changed. Unrelated edits (title,
 * description, servings, times, image, provenance) do NOT trigger
 * it — and a hand edit of instructions/ingredients also clears the
 * persisted `instructionsRewordedAt` state, because the stored text
 * is no longer the reworded text.
 *
 * Pure comparison over the content fields only; callers pair it
 * with the save paths (a metadata-only save preserves the reworded
 * timestamp, a content save through the version paths clears it).
 */

type TriggerIngredient = {
  name?: string | null;
  quantity?: number | null;
  unit?: string | null;
  notes?: string | null;
  kind?: string | null;
  isOptional?: boolean | null;
};

type TriggerInstruction = {
  body?: string | null;
  kind?: string | null;
  title?: string | null;
};

export type RewordCheckContent = {
  ingredients: readonly TriggerIngredient[];
  instructions: readonly TriggerInstruction[];
};

const ingredientKey = (ingredient: TriggerIngredient): string =>
  JSON.stringify([
    ingredient.name ?? '',
    ingredient.quantity ?? null,
    ingredient.unit ?? null,
    ingredient.notes ?? null,
    ingredient.kind ?? 'ingredient',
    ingredient.isOptional ?? false,
  ]);

const instructionKey = (instruction: TriggerInstruction): string =>
  JSON.stringify([
    instruction.body ?? '',
    instruction.kind ?? 'step',
    instruction.title ?? null,
  ]);

/** True when the ingredients or instructions differ in content or order. */
export const instructionsOrIngredientsChanged = (
  previous: RewordCheckContent,
  next: RewordCheckContent,
): boolean =>
  previous.ingredients.length !== next.ingredients.length ||
  previous.instructions.length !== next.instructions.length ||
  previous.ingredients.some(
    (ingredient, index) => ingredientKey(ingredient) !== ingredientKey(next.ingredients[index] as TriggerIngredient),
  ) ||
  previous.instructions.some(
    (instruction, index) =>
      instructionKey(instruction) !== instructionKey(next.instructions[index] as TriggerInstruction),
  );
