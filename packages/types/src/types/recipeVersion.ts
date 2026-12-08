import type {Ingredient, IngredientInput} from './ingredient.js';
import type {Instruction, InstructionInput} from './instruction.js';
import type {Tag} from './tag.js';

export type DerivedVersionRole = 'active' | 'archived' | 'draft' | 'candidate';

export type VersionCreatedVia =
  | 'ai'
  | 'manual'
  | 'import_url'
  | 'import_image'
  | 'import_text'
  | 'import_bulk'
  | 'tweak_ai'
  | 'tweak_manual'
  | 'import_review';

export type RecipeVersionSummary = {
  id: string;
  recipeId: string;
  versionNumber: number;
  title: string;
  derivedRole: DerivedVersionRole;
  cookLogCount: number;
  childVersionCount: number;
  isEditable: boolean;
  isContentLocked: boolean;
  createdVia: VersionCreatedVia;
  changeSummary: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RecipeVersionDetail = RecipeVersionSummary & {
  description: string | null;
  servings: number;
  yieldText?: string | null;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  totalTimeMin: number | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  /** Authored cooking tips (#635), in display order; empty when none. */
  tips: string[];
  derivedFromVersionId: string | null;
  ingredients: Ingredient[];
  instructions: Instruction[];
  tags: Tag[];
};

export type RecipeVersionInput = {
  title: string;
  description?: string | null;
  servings: number;
  yieldText?: string | null;
  prepTimeMin?: number | null;
  cookTimeMin?: number | null;
  totalTimeMin?: number | null;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  /** Authored cooking tips (#635), in display order; omit to leave unchanged on edit endpoints that preserve omitted fields. */
  tips?: string[];
  ingredients: IngredientInput[];
  instructions: InstructionInput[];
  tagIds: string[];
  /**
   * Optional name for the edit (stored on a branched version's
   * `change_summary`). Internal/version-tracking only.
   */
  changeSummary?: string | null;
};
