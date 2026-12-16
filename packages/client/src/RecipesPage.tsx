import type {FC} from 'react';
import {
  RecipesPage as RecipesPageView,
  type RecipesPageProps,
} from '@spudly/ui';

// Every DS page type the package root exports is re-exported
// here so the host modules that consume them — web's
// RecipesPage route page, native's RecipesListView, the
// page's dedicated test, the story fixtures, and the
// stories — take them from @eciperay/client instead of
// @spudly/ui directly. All the DS page types are package
// root exports in the pinned @spudly/ui (RecipesPageProps,
// RecipesPageSearchProps, RecipesPageItem,
// RecipesPageOwnSection, RecipesPageIngredientPicker,
// RecipesPageDiscoveryItem, RecipesPageCookLogForm,
// RecipesPageCookLogFormValues, RecipeBrowseModeLabels,
// and RecipeBrowseModeValue), so no host module needs to
// derive a shape from the props and no new type name is
// invented here.
export type {
  RecipeBrowseModeLabels,
  RecipeBrowseModeValue,
  RecipesPageCookLogForm,
  RecipesPageCookLogFormValues,
  RecipesPageDiscoveryItem,
  RecipesPageIngredientPicker,
  RecipesPageItem,
  RecipesPageOwnSection,
  RecipesPageProps,
  RecipesPageSearchProps,
} from '@spudly/ui';

/**
 * RecipesPage (#1018, DS #1137 migration): Eciperay's single
 * "Recipes" browse page — the own section (created +
 * shared-with-me) first, then public discovery content, on
 * one scroll surface. This is the page's ONLY host module
 * (Stephen, 2026-12-09: one host copy per migrated page), in
 * the shared @eciperay/client package both hosts render
 * through. It delegates to the DS-exported RecipesPage view
 * — the DS page composes DS widgets, views, and shared page
 * modules at internal paths (none are package root exports
 * in the pinned @spudly/ui), so per the issue's step 2 they
 * stay behind the DS page export: BigFooterShell, Alert,
 * DiscoveryCard, LoadingMediaRow, MasonryGrid,
 * ScrollSentinel, Thumbnail, RatingForm, AutocompletePicker,
 * Spacer, ScreenContainer, SectionHeading, and Col (widgets);
 * CatalogHeader, EmptyState, and RecipeBrowseSwitcherView
 * (views); and BoundedList, RecipeRow, and
 * useCatalogPagination (shared page modules), plus the
 * platform surface. The shim passes every prop straight
 * through and re-exports the prop types hosts use.
 */
export const RecipesPage: FC<RecipesPageProps> = (props) => {
  return <RecipesPageView {...props} />;
};
