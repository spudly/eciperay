import type {FC} from 'react';
import {
  MealPlanFormPage as MealPlanFormPageView,
  type MealPlanFormPageProps,
} from '@spudly/ui';

// Every DS page type the package root exports is re-exported
// here so the host modules that consume them — web's
// MealPlanEditPage route page, native's MealPlanEditScreen,
// the page's dedicated test, the story fixtures, and the
// stories — take them from @eciperay/client instead of
// @spudly/ui directly. Both DS page types are package root
// exports in the pinned @spudly/ui (MealPlanFormPageProps and
// MealPlanFormPageEntryOption), so no host module needs to
// derive a shape from the props and no new type name is
// invented here.
export type {
  MealPlanFormPageEntryOption,
  MealPlanFormPageProps,
} from '@spudly/ui';

/**
 * MealPlanFormPage (#1013, DS #1137 migration): the meal plan
 * form's view layer and its ONLY host module (Stephen,
 * 2026-12-09: one host copy per migrated page). It delegates
 * to the DS-exported MealPlanFormPage view — the DS page
 * composes only internal DS widgets, none a package root
 * export in the pinned @spudly/ui — passing every prop
 * straight through, and re-exports the prop types hosts use.
 */
export const MealPlanFormPage: FC<MealPlanFormPageProps> = (props) => {
  return <MealPlanFormPageView {...props} />;
};
