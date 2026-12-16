/* eslint-disable max-lines -- core recipe model: list, detail, input, and public shapes share one module */
import type {Ingredient, IngredientInput} from './ingredient.js';
import type {Instruction, InstructionInput} from './instruction.js';
import type {NutritionInfo, RecipeNutritionSummary} from './nutrition.js';
import type {Tag} from './tag.js';
import type {
  RecipeCommunityRating,
  RecipeRatingSummary,
  RecipeStarRating,
} from './recipeRating.js';
import type {VersionCreatedVia} from './recipeVersion.js';

export type RecipeVisibility = 'private' | 'unlisted' | 'public';

export type RecipeProvenanceSource =
  | 'original'
  | 'ai_generated'
  | 'import_url'
  | 'import_cookbook_photo'
  | 'import_text'
  | 'import_bulk'
  | 'shared_clone'
  | 'other'
  /**
   * Explicit "source genuinely isn't known" (#831, Stephen's
   * 2026-12-03 decision): a SET provenance record, so it satisfies
   * the make-public provenance requirement — distinct from a null
   * provenance (never recorded).
   */
  | 'unknown';

export type RecipeProvenance = {
  source: RecipeProvenanceSource;
  /** Source URL for import_url, cookbook identification for
   * import_cookbook_photo, free text for other; null otherwise. */
  detail: string | null;
  /**
   * The source author's name as captured at import (#900): the
   * schema.org `author` name on a URL import. Absent/null when the
   * source named no author or the provenance was recorded another way.
   */
  author?: string | null;
};

export type RecipeListSort =
  | 'newest'
  | 'rating'
  | 'satiety'
  | 'calories'
  | 'relevance'
  /**
   * Alphabetical by recipe title (#794 tranche 3): the A–Z browse
   * mode's real server sort, so grouping by first letter works over
   * the full library instead of one client-fetched page.
   */
  | 'title';
export type RecipeListSortDir = 'asc' | 'desc';

export type Recipe = {
  id: string;
  userId: string;
  visibility: RecipeVisibility;
  slug: string;
  contentRevision: number;
  clonedFromRecipeId: string | null;
  starRating: RecipeStarRating | null;
  versionId: string;
  versionNumber: number;
  title: string;
  description: string | null;
  servings: number;
  /** The yield as stated at the source (e.g. "24 cookies"), preserved alongside the numeric servings count; absent/null when no yield text was stated. */
  yieldText?: string | null;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  totalTimeMin: number | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  createdVia: VersionCreatedVia;
  /** Recipe-level provenance (#609); null only for legacy rows the backfill could not classify. Absent on surfaces that do not select the provenance columns. */
  provenance?: RecipeProvenance | null;
  /**
   * When the recipe's instructions were last reworded by the
   * consolidated linking pass (#1081 final tranche) — collective
   * references rewritten to name the ingredients explicitly. Null
   * when the instructions were never reworded or were hand-edited
   * since. Absent on surfaces that do not select the column.
   */
  instructionsRewordedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  sharedVia?: RecipeSharedVia;
} & RecipeNutritionSummary;

export type RecipeDetail = Recipe & {
  ingredients: Ingredient[];
  instructions: Instruction[];
  tags: Tag[];
  nutrition: NutritionInfo | null;
  communityRating: RecipeCommunityRating | null;
  /**
   * The displayed version's authored cooking tips (#635), in display
   * order; empty when the version carries none. Optional because the
   * list-item mapping (which also produces RecipeDetail) does not
   * select the version's tips — detail responses always carry it.
   */
  tips?: string[];
  /**
   * The active version's change summary, when the detail query selected
   * it: the recorded reword state (#970) the Data Quality queue reads to
   * decide whether a recipe still needs a (manual) reword. Absent on
   * surfaces that do not select the column.
   */
  activeVersionChangeSummary?: string | null;
  /**
   * "Used in" (#1063 tranche 2): recipes whose active version
   * references this recipe as a component and that the viewer may
   * read. Populated by the recipe detail route only; absent on other
   * surfaces that produce a RecipeDetail.
   */
  usedIn?: {recipeId: string; title: string}[];
};

export type RecipeInput = {
  title: string;
  description?: string | null;
  servings: number;
  yieldText?: string | null;
  prepTimeMin?: number | null;
  cookTimeMin?: number | null;
  totalTimeMin?: number | null;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  /**
   * Explicit recipe-level provenance (#609 tranche 3, MCP create path).
   * Only the source type is required; the detail is optional metadata
   * (source URL for import_url — falling back to sourceUrl — cookbook
   * identification for import_cookbook_photo, free text for other).
   * Creation paths that infer provenance from how they run omit it and
   * the server derives it from the creation path instead.
   */
  provenance?: RecipeProvenance;
  /**
   * Explicit visibility for a newly created recipe (#609 tranche 3).
   * Omitted, the server applies the provenance-based default
   * (public except shared clones and unattributed `other`).
   */
  visibility?: RecipeVisibility;
  /** Authored cooking tips (#635), in display order; omit to leave the stored tips unchanged on update. */
  tips?: string[];
  ingredients: IngredientInput[];
  instructions: InstructionInput[];
  tagIds: string[];
};

export type RecipeMetadataInput = {
  title: string;
  description?: string | null;
  servings: number;
  yieldText?: string | null;
  prepTimeMin?: number | null;
  cookTimeMin?: number | null;
  totalTimeMin?: number | null;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  tagIds: string[];
};

/**
 * The subset of recipe fields `update_recipe` may change. A field left
 * `undefined` is preserved from the stored recipe; a field set to `null` (where
 * nullable) clears it.
 */
export type RecipeUpdatePatch = {
  title?: string;
  description?: string | null;
  servings?: number;
  yieldText?: string | null;
  prepTimeMin?: number | null;
  cookTimeMin?: number | null;
  totalTimeMin?: number | null;
  sourceUrl?: string | null;
  /** Version tips (#635); providing the list replaces the stored one. */
  tips?: string[];
  ingredients?: IngredientInput[];
  instructions?: InstructionInput[];
  tagIds?: string[];
  /**
   * The version a content edit applies to (#410). Required when
   * ingredients/instructions change; naming a non-active version routes the
   * whole patch to that version. Not itself an update field.
   */
  versionId?: string;
  /**
   * With a version-path edit, make the edited version active. Defaults to
   * false: the edited version stays a draft. Not itself an update field.
   */
  activate?: boolean;
  /**
   * Recipe-level provenance to record (#609 tranche 3). Replaces the
   * stored provenance record; applied through the provenance endpoint,
   * not the version payloads. Not itself a version update field.
   */
  provenance?: RecipeProvenance;
  /**
   * Recipe visibility to set (#609 tranche 3), applied through the
   * sharing endpoint with its plan and consent gates. Not itself a
   * version update field.
   */
  visibility?: RecipeVisibility;
  /**
   * With a visibility change: the owner's publishing consent, required
   * by the sharing endpoint the first time a private recipe is
   * published. Forwarded only alongside `visibility`.
   */
  publishingConsent?: boolean;
};

export type RecipeSharingUpdateInput = {
  visibility: RecipeVisibility;
  publishingConsent?: boolean;
};

export type RecipeSharingUpdateResult = RecipeDetail & {shareToken?: string};

export type RecipeShareGrantVia = 'link' | 'explicit';

/** Set only on Shared With Me list items: how the recipe was shared. */
export type RecipeSharedVia = 'individual' | 'family';

/**
 * Recipe detail safe for anonymous viewers (no owner identifiers).
 * `authorDisplayName` is the owner's display name when they allow it to be
 * shown on public recipes, otherwise null. It is the recipe's byline only
 * when the provenance is `original` (or unrecorded); imported recipes
 * credit their provenance author or no one (#1132 — resolve the byline
 * with resolveRecipeBylineAuthor, never from this field alone).
 */
export type PublicRecipeDetail = Omit<RecipeDetail, 'userId'> & {
  authorDisplayName: string | null;
};

export type PublicRecipeDiscoverySort = RecipeListSort;

/** Summary card for public recipe browse/search results. */
export type PublicRecipeDiscoveryItem = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  servings: number;
  yieldText?: string | null;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  totalTimeMin: number | null;
  imageUrl: string | null;
  visibility: 'public';
  /**
   * The OWNER's display name (gated on their show-author preference).
   * This is NOT by itself the byline: an imported recipe must never
   * credit the owner/importer — hosts resolve the displayed byline
   * from `provenance` via resolveRecipeBylineAuthor (#1132).
   */
  authorDisplayName: string | null;
  /** Recipe-level provenance (#609); absent on payloads whose query does not select the provenance columns. List/feed payloads carry it so hosts can apply the #1132 byline rule. */
  provenance?: RecipeProvenance | null;
  updatedAt: string;
  tags: Tag[];
  communityRating: RecipeCommunityRating | null;
} & RecipeNutritionSummary;

export type PublicRecipeResponse = RecipeRatingSummary & {
  recipe: PublicRecipeDetail;
  canonicalSlug: string;
  slugMismatch?: boolean;
  /**
   * Whether the viewer the request was loaded for owns this recipe
   * (#825). Viewer-relative only — the public payload never carries an
   * owner identifier; this flag lets the web host upgrade an owner on
   * the public route to the owner form even when the authenticated
   * detail fetch did not produce the recipe. Set (true) only when the
   * load carried an authenticated user id that matches the recipe's
   * owner; absent for anonymous loads (including every SSR load) and
   * for non-owners.
   */
  viewerIsOwner?: boolean;
};

export type CreateRecipeResult = {recipeId: string; versionId: string};
