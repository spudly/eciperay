import type {
  NutritionInfo,
  PublicRecipeDetail,
  RecipeCommunityRating,
} from '@eciperay/types';

export const RECIPE_SEO_SITE_NAME = 'Eciperay';

const RECIPE_CATEGORY_TAGS: ReadonlySet<string> = new Set([
  'appetizer',
  'breakfast',
  'brunch',
  'dessert',
  'dinner',
  'drink',
  'lunch',
  'side dish',
  'snack',
]);

/** Preset cuisine tags (002_seed_preset_tags.sql) shown as tag pills. */
const RECIPE_CUISINE_TAGS: ReadonlySet<string> = new Set([
  'american',
  'asian',
  'italian',
  'mediterranean',
  'mexican',
]);

/**
 * The recipe's category label for the detail page's metadata pill (#640 / DS
 * #721): the first tag that names a preset course category, in its stored
 * (display) form, or undefined when the recipe carries no category tag.
 */
export const recipeCategoryLabel = (
  tags: readonly {name: string}[],
): string | undefined =>
  tags
    .map(tag => tag.name.trim())
    .find(name => RECIPE_CATEGORY_TAGS.has(name.toLowerCase()));

/**
 * The total-time label for the detail page's metadata pill (#640 / DS #721):
 * prep + cook summed host-side (the design system never sums label strings),
 * formatted as "45 min" / "1 h 15 min". Undefined when neither time is
 * recorded.
 */
export const formatTotalTimeLabel = (
  prepTimeMin?: number | null,
  cookTimeMin?: number | null,
  totalTimeMin?: number | null,
): string | undefined => {
  // A stored total (#899) is authoritative — it may be the only time a
  // source provided; otherwise fall back to summing prep + cook.
  const total = totalTimeMin ?? (prepTimeMin ?? 0) + (cookTimeMin ?? 0);
  if (total <= 0) {
    return undefined;
  }
  if (total < 60) {
    return `${total} min`;
  }
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
};

const remainingKeywords = (
  tagNames: string[],
  used: ReadonlySet<string>,
): string[] => {
  const keywords: string[] = [];
  for (const name of tagNames) {
    const key = name.toLowerCase();
    if (used.has(key) || keywords.some(k => k.toLowerCase() === key)) {
      continue;
    }
    keywords.push(name);
  }
  return keywords;
};

export const applyCategoryCuisineKeywords = (
  jsonLd: Record<string, unknown>,
  recipe: PublicRecipeDetail,
): void => {
  const tagNames = recipe.tags.map(tag => tag.name.trim()).filter(Boolean);
  const used = new Set<string>();
  const category = tagNames.find(name =>
    RECIPE_CATEGORY_TAGS.has(name.toLowerCase()),
  );
  if (category) {
    jsonLd['recipeCategory'] = category;
    used.add(category.toLowerCase());
  }
  const cuisine = tagNames.find(name =>
    RECIPE_CUISINE_TAGS.has(name.toLowerCase()),
  );
  if (cuisine) {
    jsonLd['recipeCuisine'] = cuisine;
    used.add(cuisine.toLowerCase());
  }
  // Google: keywords must not duplicate category/cuisine values.
  const keywords = remainingKeywords(tagNames, used);
  if (keywords.length > 0) {
    jsonLd['keywords'] = keywords.join(', ');
  }
};

const buildNutritionInformation = (
  nutrition: NutritionInfo,
): Record<string, unknown> => {
  const info: Record<string, unknown> = {
    '@type': 'NutritionInformation',
    'calories': `${nutrition.calories} calories`,
    'proteinContent': `${nutrition.proteinG} g`,
    'carbohydrateContent': `${nutrition.carbsG} g`,
    'fatContent': `${nutrition.fatG} g`,
  };
  if (nutrition.fiberG !== null) {
    info['fiberContent'] = `${nutrition.fiberG} g`;
  }
  if (nutrition.sugarG !== null) {
    info['sugarContent'] = `${nutrition.sugarG} g`;
  }
  if (nutrition.sodiumMg !== null) {
    info['sodiumContent'] = `${nutrition.sodiumMg} mg`;
  }
  return info;
};

export const applyNutritionField = (
  jsonLd: Record<string, unknown>,
  recipe: PublicRecipeDetail,
): void => {
  const {nutrition} = recipe;
  if (nutrition?.status === 'ready') {
    jsonLd['nutrition'] = buildNutritionInformation(nutrition);
  }
};

export const applyCommunityRating = (
  jsonLd: Record<string, unknown>,
  communityRating?: RecipeCommunityRating | null,
): void => {
  if (communityRating && communityRating.count > 0) {
    jsonLd['aggregateRating'] = {
      '@type': 'AggregateRating',
      'ratingValue': communityRating.average,
      'ratingCount': communityRating.count,
    };
  }
};

