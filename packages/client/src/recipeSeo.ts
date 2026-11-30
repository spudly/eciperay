import type {
  PublicRecipeDetail,
  PublicRecipeDiscoveryItem,
} from '@eciperay/types';

import {RECIPE_SEO_SITE_NAME} from './recipeSeoParts.js';
import {buildRecipePermalink} from './recipeVisibility.js';

export {RECIPE_SEO_SITE_NAME} from './recipeSeoParts.js';

export {buildRecipeJsonLd, formatSchemaDuration} from './recipeJsonLd.js';
export {
  formatTotalTimeLabel,
  recipeCategoryLabel,
} from './recipeSeoParts.js';


export const buildRecipePageTitle = (title: string): string =>
  `${title} | ${RECIPE_SEO_SITE_NAME}`;

export const buildRecipeMetaDescription = (
  description: string | null,
  title: string,
): string => {
  const trimmed = description?.trim();
  let text = `View ${title} on ${RECIPE_SEO_SITE_NAME}.`;
  if (trimmed) {
    text = trimmed;
  }
  if (text.length <= 160) {
    return text;
  }
  return `${text.slice(0, 157)}...`;
};


export const buildDiscoverItemListJsonLd = (
  recipes: PublicRecipeDiscoveryItem[],
  baseUrl: string,
): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  'itemListElement': recipes.map((recipe, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'url': buildRecipePermalink(baseUrl, recipe),
      'name': recipe.title,
    })),
});

export type RecipeSocialMeta = {
  title: string;
  description: string;
  url: string;
  imageUrl?: string;
};

export const buildRecipeSocialMeta = (
  recipe: PublicRecipeDetail,
  canonicalUrl: string,
): RecipeSocialMeta => ({
  title: buildRecipePageTitle(recipe.title),
  description: buildRecipeMetaDescription(recipe.description, recipe.title),
  url: canonicalUrl,
  ...(recipe.imageUrl ? {imageUrl: recipe.imageUrl} : {}),
});

export {type RecipeCommunityRating} from '@eciperay/types';
