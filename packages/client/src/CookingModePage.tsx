import {
  CookingModePage as CookingModePageView,
  type CookingModePageCookLogForm,
  type CookingModePageCookLogFormValues,
  type CookingModePageIngredients,
  type CookingModePageProps,
  type CookingModePageStep,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules that
// consume them — web's CookingModeHost, the app package's
// CookingModeScreen and CookingModeParts, the page's dedicated
// test, the story fixtures, and the stories — take them from
// @eciperay/client instead of @spudly/ui directly (#1033).
export type {
  CookingModePageCookLogForm,
  CookingModePageCookLogFormValues,
  CookingModePageIngredients,
  CookingModePageProps,
  CookingModePageStep,
};

/**
 * CookingModePage (#997, DS #1137 migration): the single-recipe
 * cooking mode page.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (#1033, the shared package both hosts already depend on), with
 * its fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's CookingModeHost and
 * native's CookingModeScreen both render this module imported
 * from @eciperay/client.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992): @spudly/ui exports pages only from
 * its root, and the DS CookingModePage's widgets and views
 * (FullScreenShell, SwipeShellView, LoadingScope, TextSkeleton,
 * Col, RatingForm, StepOverlay, ScaledIngredientsView, and
 * StepNavControls — design-system `main`
 * src/pages/eciperay/CookingModePage.tsx) live at internal DS
 * paths and only the DS page itself may compose them. So this
 * host copy delegates to the DS-exported CookingModePage view,
 * passing the host-composed steps, scaled-ingredients panel,
 * cook-log form data, and prev / next / done callbacks straight
 * through, and re-exports the types host modules consume.
 * Behavior is exactly the DS page's. The full inlined copy can
 * replace this delegation unchanged once the DS exports the
 * widgets from the package root and this host bumps @spudly/ui.
 */
export function CookingModePage(props: CookingModePageProps) {
  return <CookingModePageView {...props} />;
}
