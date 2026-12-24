import {z} from 'zod';

import {MAX_RECIPE_TIP_LENGTH, MAX_RECIPE_TIPS} from './recipeTips.js';

export {validate, parseAiJson} from './validate.js';

// ─── Ingredient / Instruction primitives ──────────────────────────────────────

const IngredientInputSchema = z.object({
  // Optional existing ID (#643): preserving it across a version rewrite
  // keeps instruction ingredientReferences pointing at live rows.
  id: z.string().min(1).optional(),
  sortOrder: z.number().int().nonnegative(),
  // #896: group heading rows carry their text in name and null the rest.
  // #1063: 'recipe' rows reference a component recipe (componentRecipeId).
  kind: z.enum(['ingredient', 'heading', 'recipe']).optional(),
  componentRecipeId: z.string().min(1).nullable().optional(),
  name: z.string().min(1),
  quantity: z.number().nullable(),
  unit: z.string().nullable(),
  notes: z.string().nullable(),
  isOptional: z.boolean(),
});

const InstructionInputSchema = z.object({
  stepNumber: z.number().int().positive(),
  // #896: section heading rows carry their text in body; a step's name
  // (HowToStep.name) rides in title. Both optional for older hosts.
  kind: z.enum(['step', 'heading']).optional(),
  title: z.string().nullable().optional(),
  body: z.string().min(1),
  // #643: IDs of this version's ingredients the step uses; validated
  // against the version's ingredients again on write.
  ingredientReferences: z.array(z.string().min(1)).optional(),
});

/**
 * Recipe version tips (#635): at most MAX_RECIPE_TIPS entries, each at
 * most MAX_RECIPE_TIP_LENGTH chars. Empty/whitespace entries are dropped
 * at save time (lib/recipeTips.ts), not rejected here.
 */
const RecipeTipsSchema = z
  .array(z.string().max(MAX_RECIPE_TIP_LENGTH))
  .max(MAX_RECIPE_TIPS);

// ─── Recipe import (from URL or image) ────────────────────────────────────────

export const RecipeImportSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable(),
  servings: z.number().int().positive(),
  yieldText: z.string().nullable().optional(),
  prepTimeMin: z.number().int().nonnegative().nullable(),
  cookTimeMin: z.number().int().nonnegative().nullable(),
  totalTimeMin: z.number().int().nonnegative().nullable(),
  sourceUrl: z.url().nullish(),
  sourceTagNames: z.array(z.string()).optional(),
  ingredients: z.array(IngredientInputSchema),
  instructions: z.array(InstructionInputSchema),
});

// ─── API request bodies ────────────────────────────────────────────────────────

const StarRating = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

/**
 * Caller-declared recipe provenance (#609): the source type is required;
 * the detail is optional metadata — send null for none (validated per
 * source type in lib/recipeProvenance.ts).
 */
const RecipeProvenanceSchema = z.object({
  source: z.enum([
    'original',
    'ai_generated',
    'import_url',
    'import_cookbook_photo',
    'import_text',
    'import_bulk',
    'shared_clone',
    'other',
    'unknown',
  ]),
  detail: z.string().nullable(),
});

const RecipeVisibilitySchema = z.enum([
  'private',
  'unlisted',
  'public',
]);

export const RecipeInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullish(),
  servings: z.number().int().positive(),
  yieldText: z.string().nullish(),
  prepTimeMin: z.number().int().nonnegative().nullish(),
  cookTimeMin: z.number().int().nonnegative().nullish(),
  totalTimeMin: z.number().int().nonnegative().nullish(),
  imageUrl: z.url().nullish(),
  sourceUrl: z.url().nullish(),
  provenance: RecipeProvenanceSchema.optional(),
  visibility: RecipeVisibilitySchema.optional(),
  tips: RecipeTipsSchema.optional(),
  ingredients: z.array(IngredientInputSchema),
  instructions: z.array(InstructionInputSchema),
  tagIds: z.array(z.uuid()),
});

/** PATCH /recipes/:id/provenance body (#609 tranche 3). */
export const RecipeProvenancePatchSchema = RecipeProvenanceSchema;

export const RecipeMetadataInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullish(),
  servings: z.number().int().positive(),
  yieldText: z.string().nullish(),
  prepTimeMin: z.number().int().nonnegative().nullish(),
  cookTimeMin: z.number().int().nonnegative().nullish(),
  totalTimeMin: z.number().int().nonnegative().nullish(),
  imageUrl: z.url().nullish(),
  sourceUrl: z.url().nullish(),
  tagIds: z.array(z.uuid()),
});

export const RecipeRatingInputSchema = z.object({stars: StarRating});

export const RecipeCommentInputSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export const RecipeVersionInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullish(),
  servings: z.number().int().positive(),
  yieldText: z.string().nullish(),
  prepTimeMin: z.number().int().nonnegative().nullish(),
  cookTimeMin: z.number().int().nonnegative().nullish(),
  totalTimeMin: z.number().int().nonnegative().nullish(),
  imageUrl: z.url().nullish(),
  sourceUrl: z.url().nullish(),
  tips: RecipeTipsSchema.optional(),
  ingredients: z.array(IngredientInputSchema),
  instructions: z.array(InstructionInputSchema),
  tagIds: z.array(z.uuid()),
});

export const RecipeVersionEditInputSchema = RecipeVersionInputSchema.extend({
  activate: z.boolean().optional(),
  changeSummary: z.string().trim().min(1).max(200).optional(),
  expectedContentRevision: z.number().int().nonnegative().optional(),
});

export const RecipeSharingPatchSchema = z.object({
  visibility: z.enum(['private', 'unlisted', 'public']),
  publishingConsent: z.boolean().optional(),
});

export const RecipeCloneSchema = z.object({
  shareToken: z.string().min(1).optional(),
});

export const CookLogInputSchema = z.object({
  authorStarRating: StarRating.nullish(),
  notes: z.string().max(4000).nullish(),
});

export const RecipeUpdateSchema = z.object({imageUrl: z.url()});

export const TagInputSchema = z.object({
  name: z.string().min(1).max(50),
  color: z
    .string()
    .regex(/^#[\da-f]{6}$/i)
    .optional(),
});

export const ImportUrlSchema = z.object({
  url: z.url(),
  // Set after the duplicate warning (409 duplicate_recipe) to import a
  // second copy anyway (#296).
  allowDuplicate: z.boolean().optional(),
});

export const ImportImageSchema = z.object({
  imageBase64: z.string().min(1),
  mediaType: z
    .enum(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
    .optional(),
  allowDuplicate: z.boolean().optional(),
});

/**
 * Max request size for pasted content. Embedded base64 images are stripped
 * before recipe text is validated, but the raw payload can be much larger.
 */
const IMPORT_TEXT_REQUEST_MAX = 10_000_000;
/** Max length of recipe content after HTML is stripped. */
export const IMPORT_TEXT_PLAIN_MAX = 100_000;

export const ImportTextSchema = z.object({
  text: z.string().min(1).max(IMPORT_TEXT_REQUEST_MAX),
  // Optional source link for pasted text (#1056): validated with the
  // same z.url() the URL-import schema applies to its `url`, so a text
  // import can record where the recipe came from (#609 provenance).
  sourceUrl: z.url().optional(),
  allowDuplicate: z.boolean().optional(),
});

const IMPORT_AI_PROMPT_MAX = 2000;

export const ImportAiSchema = z.object({
  prompt: z.string().trim().min(10).max(IMPORT_AI_PROMPT_MAX),
});

export const TweakAiSchema = z.object({
  prompt: z.string().trim().min(10).max(IMPORT_AI_PROMPT_MAX),
});

export const TweakAiStartSchema = z.object({
  prompt: z.string().trim().min(10).max(IMPORT_AI_PROMPT_MAX),
});

export const TweakAiMessageSchema = z.object({
  content: z.string().trim().min(1).max(IMPORT_AI_PROMPT_MAX),
});

// ─── Bulk export / import ─────────────────────────────────────────────────────

const RecipeExportImageSchema = z.object({
  base64: z.string().min(1),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
});

const RecipeExportTagSchema = z.object({
  name: z.string().min(1).max(50),
  color: z
    .string()
    .regex(/^#[\da-f]{6}$/i)
    .optional(),
});

const RecipeExportRecordSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable(),
  servings: z.number().int().positive(),
  yieldText: z.string().nullish(),
  prepTimeMin: z.number().int().nonnegative().nullable(),
  cookTimeMin: z.number().int().nonnegative().nullable(),
  totalTimeMin: z.number().int().nonnegative().nullish(),
  starRating: StarRating.nullable(),
  sourceUrl: z.url().nullable(),
  tips: RecipeTipsSchema.optional(),
  tags: z.array(RecipeExportTagSchema),
  ingredients: z.array(IngredientInputSchema),
  instructions: z.array(InstructionInputSchema),
  image: RecipeExportImageSchema.optional(),
});

export const BulkImportSchema = z.object({
  formatVersion: z.literal(1).optional(),
  exportedAt: z.string().optional(),
  recipes: z.array(RecipeExportRecordSchema).min(1),
});

export const SyncUserSchema = z.object({
  displayName: z.string().max(100).optional(),
});

export const FamilySharingCreateSchema = z.object({email: z.email()});

export const InterestSignalInputSchema = z.object({
  signal: z.enum(['interest', 'disinterest']),
  dwellMs: z.number().int().nonnegative().nullable().optional(),
});

export const AuthorDisplaySchema = z.object({
  displayName: z.string().max(100).nullable(),
  showOnPublicRecipes: z.boolean(),
});

const GenerateRecipeImageIngredientSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().nullable().optional(),
  unit: z.string().nullable().optional(),
});

export const GenerateRecipeImageSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullish(),
  ingredients: z.array(GenerateRecipeImageIngredientSchema).default([]),
  instructions: z.array(z.string()).default([]),
});

export const GenerateRecipeDescriptionSchema = z.object({
  title: z.string().min(1),
  ingredients: z.array(z.string()).default([]),
  instructions: z.array(z.string()).default([]),
  prepTimeMin: z.number().int().nonnegative().nullish(),
  cookTimeMin: z.number().int().nonnegative().nullish(),
  totalTimeMin: z.number().int().nonnegative().nullish(),
});

// ─── AI response shapes ────────────────────────────────────────────────────────

const AiSubstitutionSchema = z.object({
  ingredient: z.string(),
  suggestions: z.array(z.string()),
});

export const AiSubstitutionsResponseSchema = z.array(AiSubstitutionSchema);

export const AiIngredientLinksResponseSchema = z.object({
  links: z.array(
    z.object({
      instructionId: z.string(),
      ingredientIds: z.array(z.string()),
    }),
  ),
  // #1081 tranche 2: the collective references the pass resolved, so
  // callers can show what was resolved. Optional — older/truncated
  // shapes without it still validate (and yield no resolutions).
  resolvedCollectives: z
    .array(
      z.object({
        instructionId: z.string(),
        term: z.string(),
        ingredientIds: z.array(z.string()),
      }),
    )
    .optional(),
  // #1081 final tranche: for each step whose collective was resolved,
  // the step text rewritten naming the ingredients explicitly.
  // Optional — matcher-only and older shapes omit it. Entries are
  // validated against the resolved collectives server-side before
  // they are ever surfaced or applied.
  rewordedSteps: z
    .array(
      z.object({
        instructionId: z.string(),
        text: z.string(),
      }),
    )
    .optional(),
});

/**
 * AI repair completion (#1083): the missing side only — ingredients a
 * step mentions but the list lacks (with a sensible quantity), and
 * instruction steps for preparations no step performs. Validated
 * server-side before surfacing (see repairRecipe.ts).
 */
export const AiRecipeRepairsResponseSchema = z.object({
  addedIngredients: z
    .array(
      z.object({
        name: z.string(),
        quantityText: z.string().optional(),
      }),
    )
    .default([]),
  addedSteps: z
    .array(
      z.object({
        body: z.string(),
        afterInstructionId: z.string().optional(),
      }),
    )
    .default([]),
});

/**
 * Per-100g values for ONE ingredient — the #1051 AI-estimate tier.
 * Same nutrient fields as the whole-recipe schema, minus the
 * recipe-level prepared weight: an estimate row stores per-100g
 * values in the ingredient_nutrition cache, like a USDA/OFF row.
 */
export const AiIngredientNutritionResponseSchema = z.object({
  calories: z.number().nonnegative(),
  proteinG: z.number().nonnegative(),
  carbsG: z.number().nonnegative(),
  fatG: z.number().nonnegative(),
  fiberG: z.number().nonnegative().nullable(),
  sugarG: z.number().nonnegative().nullable(),
  sodiumMg: z.number().nonnegative().nullable(),
  disclaimer: z.string(),
});

/** Count-portion gram weights for ONE ingredient — the #1279 AI portion fallback. */
export const AiIngredientPortionsResponseSchema = z.object({
  portions: z.array(
    z.object({
      label: z.string().min(1),
      grams: z.number().positive(),
    }),
  ),
  disclaimer: z.string(),
});

/** Total gram weight of ONE stated quantity of an ingredient — the #1385 AI weight fallback. */
export const AiIngredientWeightResponseSchema = z.object({
  grams: z.number().positive(),
  disclaimer: z.string(),
});

export const AiNutritionResponseSchema = z.object({
  calories: z.number().nonnegative(),
  proteinG: z.number().nonnegative(),
  carbsG: z.number().nonnegative(),
  fatG: z.number().nonnegative(),
  fiberG: z.number().nonnegative().nullable(),
  sugarG: z.number().nonnegative().nullable(),
  sodiumMg: z.number().nonnegative().nullable(),
  preparedWeightG: z.number().positive(),
  disclaimer: z.string(),
});

export {
  MealInputSchema,
  MealPlanInputSchema,
  NutritionGoalsSchema,
} from './mealSchemas.js';
