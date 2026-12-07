import type {
  Ingredient,
  PublicRecipeDetail,
  RecipeCommunityRating,
} from '@eciperay/types';

import {formatScaledIngredientLine} from './recipeScaling.js';
import {
  applyCategoryCuisineKeywords,
  applyCommunityRating,
  applyNutritionField,
  RECIPE_SEO_SITE_NAME,
} from './recipeSeoParts.js';

export const formatSchemaDuration = (
  minutes: number | null,
): string | undefined => {
  if (minutes === null || minutes <= 0) {
    return undefined;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) {
    return `PT${mins}M`;
  }
  if (mins === 0) {
    return `PT${hours}H`;
  }
  return `PT${hours}H${mins}M`;
};


const formatIngredientForSchema = (ingredient: Ingredient): string =>
  formatScaledIngredientLine(
    {
      name: ingredient.name,
      quantity: ingredient.quantity,
      unit: ingredient.unit,
    },
    1,
  );

type SchemaInstruction = Record<string, unknown>;

/**
 * Regroup the flat instruction list into schema.org sections (#896):
 * steps before the first heading emit as bare HowToSteps; each heading
 * row opens a HowToSection collecting the step rows that follow it.
 * `position` counts step rows only (continuous across sections, per
 * Stephen's approved answer) and a step's `title` emits as its `name`.
 * Ingredient heading rows are omitted from recipeIngredient — schema.org
 * defines no ingredient grouping, and emitting heading text as an
 * ingredient string would corrupt other parsers.
 */
const buildSchemaInstructions = (
  instructions: PublicRecipeDetail['instructions'],
): SchemaInstruction[] => {
  const out: SchemaInstruction[] = [];
  let section: SchemaInstruction | null = null;
  let sectionSteps: SchemaInstruction[] = [];
  let position = 0;
  const flushSection = () => {
    if (section) {
      section['itemListElement'] = sectionSteps;
      out.push(section);
      section = null;
      sectionSteps = [];
    }
  };
  for (const row of instructions) {
    if (row.kind === 'heading') {
      flushSection();
      section = {'@type': 'HowToSection', 'name': row.body};
      sectionSteps = [];
      continue;
    }
    position += 1;
    const step: SchemaInstruction = {
      '@type': 'HowToStep',
      'text': row.body,
      position,
    };
    if (row.title) {
      step['name'] = row.title;
    }
    if (section) {
      sectionSteps.push(step);
    } else {
      out.push(step);
    }
  }
  flushSection();
  return out;
};

const buildRecipeDescription = (recipe: PublicRecipeDetail): string => {
  const trimmed = recipe.description?.trim();
  if (trimmed) {
    return trimmed;
  }
  return `A recipe shared on ${RECIPE_SEO_SITE_NAME}.`;
};

const applyRecipeTimingFields = (
  jsonLd: Record<string, unknown>,
  recipe: PublicRecipeDetail,
): void => {
  const prepTime = formatSchemaDuration(recipe.prepTimeMin);
  if (prepTime) {
    jsonLd['prepTime'] = prepTime;
  }
  const cookTime = formatSchemaDuration(recipe.cookTimeMin);
  if (cookTime) {
    jsonLd['cookTime'] = cookTime;
  }
  // totalTime is only honest when both parts are known. A known
  // zero-minute part still counts: decide from the nullable source
  // values, not from the formatted (positive-only) durations.
  if (recipe.prepTimeMin !== null && recipe.cookTimeMin !== null) {
    const totalTime = formatSchemaDuration(
      recipe.prepTimeMin + recipe.cookTimeMin,
    );
    if (totalTime) {
      jsonLd['totalTime'] = totalTime;
    }
  }
};

const applyAuthorField = (
  jsonLd: Record<string, unknown>,
  recipe: PublicRecipeDetail,
): void => {
  // The server only exposes authorDisplayName when the owner allows
  // their name on public recipes; never emit author otherwise.
  if (recipe.visibility !== 'public') {
    return;
  }
  const name = recipe.authorDisplayName?.trim();
  if (name) {
    jsonLd['author'] = {'@type': 'Person', name};
  }
};

const applyImageAndDateFields = (
  jsonLd: Record<string, unknown>,
  recipe: PublicRecipeDetail,
): void => {
  // The recipe model carries exactly one image URL; emit what exists
  // and never fabricate aspect-ratio crops that were never generated.
  if (recipe.imageUrl) {
    jsonLd['image'] = recipe.imageUrl;
  }
  if (recipe.createdAt) {
    jsonLd['datePublished'] = recipe.createdAt;
  }
};

/** Preset course tags (002_seed_preset_tags.sql) shown as tag pills. */

export const buildRecipeJsonLd = (
  recipe: PublicRecipeDetail,
  canonicalUrl: string,
  communityRating?: RecipeCommunityRating | null,
): Record<string, unknown> => {
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    'name': recipe.title,
    'description': buildRecipeDescription(recipe),
    'url': canonicalUrl,
    'recipeYield': recipe.yieldText ?? `${recipe.servings} servings`,
    'recipeIngredient': recipe.ingredients
      .filter(ingredient => ingredient.kind !== 'heading')
      .map(formatIngredientForSchema),
    'recipeInstructions': buildSchemaInstructions(recipe.instructions),
  };

  applyImageAndDateFields(jsonLd, recipe);
  applyRecipeTimingFields(jsonLd, recipe);
  applyAuthorField(jsonLd, recipe);
  applyCategoryCuisineKeywords(jsonLd, recipe);
  applyNutritionField(jsonLd, recipe);
  applyCommunityRating(jsonLd, communityRating);

  return jsonLd;
};

/**
 * ItemList of the public recipes listed on Discover, in display order — makes
 * the page eligible for the Recipe host carousel enhancement.
 */
