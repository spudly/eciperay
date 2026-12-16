import {
  buildPublicRecipeHead,
  buildRecipeJsonLd,
  type RecipeCommunityRating,
} from '@eciperay/client';
import type {PublicRecipeDetail} from '@eciperay/types';
import {useMemo} from 'react';

import {serializeForInlineScript} from '../lib/scriptJson.js';

import {PageHead} from './PageHead.js';

type RecipePageHeadProps = {
  recipe: PublicRecipeDetail;
  canonicalUrl: string;
  communityRating?: RecipeCommunityRating | null;
};

// The public recipe page's head: the shared head config (#414)
// rendered by PageHead, plus the Recipe JSON-LD (#411's structured
// data) as an inline script rendered with the page — so the SSR
// document carries it too (#984), instead of an effect appending it
// to the head after load, where crawlers never saw it server-side.
export const RecipePageHead = ({
  recipe,
  canonicalUrl,
  communityRating,
}: RecipePageHeadProps) => {
  const config = useMemo(
    () => buildPublicRecipeHead(recipe, canonicalUrl),
    [recipe, canonicalUrl],
  );

  return (
    <>
      <PageHead config={config} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeForInlineScript(
            buildRecipeJsonLd(recipe, canonicalUrl, communityRating),
          ),
        }}
      />
    </>
  );
};
