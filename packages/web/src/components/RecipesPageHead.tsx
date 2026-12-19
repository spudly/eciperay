import {buildDiscoverItemListJsonLd} from '@eciperay/client';
import type {PublicRecipeDiscoveryItem} from '@eciperay/types';

import {useDocumentOrigin} from '../lib/documentOrigin.js';
import {serializeForInlineScript} from '../lib/scriptJson.js';

type RecipesPageHeadProps = {recipes: PublicRecipeDiscoveryItem[]};

// Emits the public browse ItemList JSON-LD (#411) as an inline
// script rendered with the page, the same treatment RecipePageHead
// gives the Recipe JSON-LD — so the SSR document carries it too
// (#984). It is part of the unified Recipes page's head (#622): the
// signed-out browse renders it alongside StaticPageHead.
export const RecipesPageHead = ({recipes}: RecipesPageHeadProps) => {
  const origin = useDocumentOrigin();

  // Google's carousel markup needs at least two listed recipes.
  if (recipes.filter(recipe => recipe.visibility === 'public').length < 2) {
    return null;
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: serializeForInlineScript(
          buildDiscoverItemListJsonLd(recipes, origin),
        ),
      }}
    />
  );
};
