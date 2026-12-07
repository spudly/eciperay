import type {RecipeCommunityRating, RecipeStarRating} from '@eciperay/types';

import {DISCOVER_NO_RATINGS_LABEL} from './discoverCopy.js';
import {formatCommunityRatingLabel} from './recipeEngagement.js';

type RatingSource = {
  starRating?: RecipeStarRating | null;
  communityRating?: RecipeCommunityRating | null;
};

/** Owner personal rating, else community average. */
export const getDisplayRating = (source: RatingSource): number | null => {
  if (typeof source.starRating === 'number') {
    return source.starRating;
  }
  return source.communityRating?.average ?? null;
};

export const formatDisplayRatingLabel = (
  source: RatingSource,
  noRatingsLabel: string = DISCOVER_NO_RATINGS_LABEL,
): string => {
  if (typeof source.starRating === 'number') {
    return `${source.starRating.toFixed(1)}★`;
  }
  if (source.communityRating) {
    return formatCommunityRatingLabel(
      source.communityRating.average,
      source.communityRating.count,
    );
  }
  return noRatingsLabel;
};
