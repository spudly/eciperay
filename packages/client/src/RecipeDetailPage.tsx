import type {FC} from 'react';
import {
  RecipeDetailPage as RecipeDetailPageView,
  type RecipeDetailPageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules
// that consume them — web's RecipeDetailPage route page,
// RecipeDetailHost, and RecipeGuestHost, native's
// RecipeDetailScreen and RecipeDetailView, the client's own
// recipeAttribution, the page's dedicated test, the story
// fixtures, and the stories — take them from @eciperay/client
// instead of @spudly/ui directly. All the DS page types are
// package root exports in the pinned @spudly/ui, so no host
// module needs to derive a shape from the props and no new
// type name is invented here.
export type {
  RecipeDetailPageAttribution,
  RecipeDetailPageComments,
  RecipeDetailPageConfirmation,
  RecipeDetailPageCookLog,
  RecipeDetailPageCookLogForm,
  RecipeDetailPageCookLogFormValues,
  RecipeDetailPageGuestOverviewProps,
  RecipeDetailPageGuestReadyProps,
  RecipeDetailPageHistoryProps,
  RecipeDetailPageIngredient,
  RecipeDetailPageIngredientsProps,
  RecipeDetailPageInstruction,
  RecipeDetailPageInstructionsProps,
  RecipeDetailPageLifecycle,
  RecipeDetailPageNutritionFact,
  RecipeDetailPageNutritionFactKind,
  RecipeDetailPageNutritionProps,
  RecipeDetailPageOverviewProps,
  RecipeDetailPageProps,
  RecipeDetailPageRatings,
  RecipeDetailPageReadyProps,
  RecipeDetailPageSharing,
  RecipeDetailPageSharingConsentSpan,
  RecipeDetailPageSubstitution,
  RecipeDetailPageTag,
  RecipeDetailPageVersionHistoryEntry,
  RecipeDetailPageVersionHistoryProps,
  RecipeDetailPageWarnings,
} from '@spudly/ui';

/**
 * RecipeDetailPage (#1016, DS #1137 migration): the page's
 * only host module — one host copy per migrated page, in
 * the shared @eciperay/client package both hosts render
 * through. It delegates to the DS-exported page because the
 * widgets that page composes are not package root exports
 * in the pinned @spudly/ui, so the page body stays in the
 * DS until it exports them; this copy passes every prop
 * straight through and re-exports the types hosts consume.
 */
export const RecipeDetailPage: FC<RecipeDetailPageProps> = (props) => {
  return <RecipeDetailPageView {...props} />;
};
