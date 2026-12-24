import type {FC} from 'react';
import {RecipesPage as RecipesPageView} from '@spudly/ui/pages';
import type {RecipesPageProps} from '@spudly/ui/pages';

// Every DS page type is re-exported here so the host modules
// that consume them — web's RecipesPage route page, native's
// RecipesListView, the dedicated test, the fixtures, and the
// stories — take them from @eciperay/client instead of
// @spudly/ui. All of them are package root exports in the
// pinned @spudly/ui, so no host module derives a shape from
// the props and no new type name is invented here.
export type {RecipeBrowseModeLabels, RecipeBrowseModeValue, RecipesPageCookLogForm, RecipesPageCookLogFormValues, RecipesPageDiscoveryItem, RecipesPageIngredientPicker, RecipesPageItem, RecipesPageOwnSection, RecipesPageProps, RecipesPageSearchProps} from '@spudly/ui/pages';

/**
 * RecipesPage (#1018, DS #1137 migration): Eciperay's single
 * "Recipes" browse page — own section first, then discovery,
 * on one scroll surface. The page's ONLY host module, in the
 * shared @eciperay/client package both hosts render through.
 * It delegates to the DS-exported view: the DS page composes
 * widgets, views, and shared page modules at internal paths
 * (none are package root exports in the pinned @spudly/ui),
 * so per step 2 they stay behind the DS page export.
 */
export const RecipesPage: FC<RecipesPageProps> = (props) => {
  return <RecipesPageView {...props} />;
};
