import {
  formatCondensedNutritionParts,
  formatDiscoveryListMeta,
  formatRecipeListSubtitle,
  formatSatietyLabel,
  formatServingsLabel,
  getDisplayRating,
} from '@eciperay/client/recipeListDisplay';
import {resizedImageUrl} from '@eciperay/client/resizedImageUrl';
import type {PublicRecipeDiscoveryItem, RecipeDetail} from '@eciperay/types';
import type {RecipesPageProps} from '@spudly/ui';

/**
 * SSR view-model for the unified browse page at /recipes (#622).
 *
 * Maps the public discovery feed's first page (loadPublicRecipes) to the design
 * system's RecipesPage props in its public variant — the one unified browse
 * page — for the anonymous, first-paint render. The footer is NOT among
 * them: since #793 the page renders inside the AppShellPage wrap
 * (renderRecipes.tsx), whose shell carries the shared footer, exactly
 * as the web host's AppShell does. The mapping mirrors the web
 * host's signed-out mapping (packages/web/src/pages/RecipesPage.tsx) so the
 * server HTML and the client-rendered page agree: same subtitle composition
 * (author byline when there is one, plus the discovery meta), same 400px image
 * resize, same permalink hrefs, default filter state, and the shared footer
 * data (mirrored here, as in buildPublicRecipePageProps, because the server
 * cannot import from the web package). Intent callbacks are inert in server
 * HTML: the client re-renders the page with live callbacks on mount, and
 * signed-in personalization applies client-side once auth resolves.
 */

const noop = () => {
  // Intentionally inert: intent callbacks do nothing in server-rendered
  // HTML; the hydrated web host re-renders with the live callbacks.
};

const formatAuthorName = (authorDisplayName: string | null): string | null => {
  const trimmed = authorDisplayName?.trim();
  return trimmed || null;
};

export const buildRecipesPageProps = (
  recipes: PublicRecipeDiscoveryItem[],
): RecipesPageProps => ({
  variant: 'public',
  title: 'Discover recipes',
  searchPlaceholder: 'Search public recipes…',
  emptyMessage:
    'No public recipes yet — new dishes show up here as cooks share them.',
  errorMessage: null,
  recipes: recipes.map(recipe => {
    const authorName = formatAuthorName(recipe.authorDisplayName);
    return {
      id: recipe.id,
      title: recipe.title,
      subtitle: `${authorName ? `By ${authorName} · ` : ''}${formatDiscoveryListMeta(recipe, 'No ratings yet')}`,
      imageUrl: resizedImageUrl(recipe.imageUrl, 400),
      href: `/recipe/${recipe.id}/${recipe.slug}`,
    };
  }),
  loading: false,
  isFetchingNextPage: false,
  onLoadMore: noop,
  search: '',
  onSearchChange: noop,
  ingredient: '',
  onIngredientChange: noop,
  minCalories: '',
  onMinCaloriesChange: noop,
  maxCalories: '',
  onMaxCaloriesChange: noop,
  minSatiety: '',
  onMinSatietyChange: noop,
  maxSatiety: '',
  onMaxSatietyChange: noop,
  sort: 'newest',
  onSortChange: noop,
  sortDir: 'desc',
  onSortDirChange: noop,
});

// ---------------------------------------------------------------------------
// Signed-in mapping (#793): mirrors the web host's SignedInRecipesPage
// mapping in packages/web/src/pages/RecipesPage.tsx — own rows first
// (the host's subtitle composition and display rating, hrefs via the
// app detail path), then shared-with-me rows (the shared subtitle
// formatter, the "Shared"/"Family" badge, and the public-permalink
// href), with the discovery section below in the same public mapping
// as the anonymous variant. The one deliberate omission is the ⚠
// warning indicator on warned own rows: it is computed by
// @eciperay/client's recipeWarnings module, which the server package
// cannot import (not an exported client subpath); the client takeover
// re-renders with it.

const RESERVED_RECIPE_SLUGS = new Set(['cook', 'edit', 'tweak-ai']);

/** Mirror of the client's buildRecipePath for a stored slug. */
const buildOwnRecipePath = (recipe: RecipeDetail): string => {
  const slug = RESERVED_RECIPE_SLUGS.has(recipe.slug)
    ? `${recipe.slug}-recipe`
    : recipe.slug;
  return `/recipes/${encodeURIComponent(recipe.id)}/${encodeURIComponent(slug)}`;
};

const formatOwnSubtitle = (recipe: RecipeDetail): string =>
  `${formatServingsLabel(recipe.servings)}${recipe.cookTimeMin ? ` · ${recipe.cookTimeMin} min` : ''} · ${[
    ...formatCondensedNutritionParts(recipe),
    formatSatietyLabel(recipe.satietyScore, recipe.nutritionStatus),
  ].join(' · ')}`;

const toDiscoveryItem = (recipe: PublicRecipeDiscoveryItem) => {
  const authorName = formatAuthorName(recipe.authorDisplayName);
  return {
    id: recipe.id,
    title: recipe.title,
    subtitle: `${authorName ? `By ${authorName} · ` : ''}${formatDiscoveryListMeta(recipe, 'No ratings yet')}`,
    imageUrl: resizedImageUrl(recipe.imageUrl, 400),
    href: `/recipe/${recipe.id}/${recipe.slug}`,
  };
};

export const buildSignedInRecipesPageProps = (data: {
  own: RecipeDetail[];
  shared: RecipeDetail[];
  discovery: PublicRecipeDiscoveryItem[];
}): RecipesPageProps => ({
  variant: 'signed-in',
  ownTitle: 'Your recipes',
  ownRecipes: [
    ...data.own.map(recipe => ({
      id: recipe.id,
      href: buildOwnRecipePath(recipe),
      title: recipe.title,
      subtitle: formatOwnSubtitle(recipe),
      rating: getDisplayRating(recipe),
      imageUrl: resizedImageUrl(recipe.imageUrl, 400),
    })),
    ...data.shared.map(recipe => ({
      id: recipe.id,
      href: `/recipe/${recipe.id}/${recipe.slug}`,
      title: recipe.title,
      subtitle: formatRecipeListSubtitle(recipe),
      imageUrl: resizedImageUrl(recipe.imageUrl, 400),
      badgeLabel: recipe.sharedVia === 'family' ? 'Family' : 'Shared',
    })),
  ],
  loadingOwn: false,
  ownErrorMessage: null,
  isFetchingNextOwnPage: false,
  ownLoadMoreErrorMessage: null,
  onOwnLoadMoreRetry: noop,
  discoveryTitle: 'Discover',
  discoveryRecipes: data.discovery.map(toDiscoveryItem),
  loadingDiscovery: false,
  discoveryErrorMessage: null,
  discoveryEmptyTitle:
    'No public recipes yet — new dishes show up here as cooks share them.',
  isFetchingNextPage: false,
  onLoadMore: noop,
  search: '',
  onSearchChange: noop,
  ingredient: '',
  onIngredientChange: noop,
  minCalories: '',
  onMinCaloriesChange: noop,
  maxCalories: '',
  onMaxCaloriesChange: noop,
  minSatiety: '',
  onMinSatietyChange: noop,
  maxSatiety: '',
  onMaxSatietyChange: noop,
  sort: 'newest',
  onSortChange: noop,
  sortDir: 'desc',
  onSortDirChange: noop,
});
