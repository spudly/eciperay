import type {IngredientInput} from './ingredient.js';
import type {InstructionInput} from './instruction.js';

export type RecipeImport = {
  title: string;
  description: string | null;
  servings: number | null;
  /** The yield exactly as the source stated it (e.g. "24 cookies"), when it was not a bare servings count; null when the source gave no yield text worth preserving. */
  yieldText?: string | null;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  totalTimeMin: number | null;
  sourceUrl: string | null;
  /** The source author's name as stated by the source (#900: schema.org `author` on a URL import); null when the source named no author. Stored on the recipe's provenance record at save. */
  sourceAuthor?: string | null;
  /**
   * Classification the source declared for the recipe (schema.org
   * category / cuisine / keywords, or the fallback parser's equivalent),
   * normalized and capped by the producer. Import preparation resolves
   * these names against the importing user's existing tags; producers
   * that have no source metadata leave the field undefined.
   */
  sourceTagNames?: string[];
  ingredients: IngredientInput[];
  instructions: InstructionInput[];
};

/**
 * An existing library recipe that an import duplicates: same normalized
 * title and same normalized ingredient list (issue #296).
 */
export type DuplicateRecipeMatch = {
  recipeId: string;
  title: string;
};
