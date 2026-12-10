import {
  CookingModePage as CookingModePageView,
  type CookingModePageCookLogForm,
  type CookingModePageIngredients,
  type CookingModePageProps,
  type CookingModePageStep,
} from '@spudly/ui';

// Only the types a host module actually consumes are re-exported
// here (the page's dedicated test, the story fixtures, and the
// stories); the rest of the DS page's types stay importable from
// @spudly/ui directly.
export type {
  CookingModePageCookLogForm,
  CookingModePageIngredients,
  CookingModePageProps,
  CookingModePageStep,
};

/**
 * CookingModePage (#997, DS #1137 migration): the single-recipe
 * cooking mode page, hosted locally so CookingModeHost renders
 * this host module instead of importing the page from @spudly/ui
 * directly.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in the web package,
 * with its fixtures, stories, and test beside it, once. There
 * is no app-package twin: native's CookingModeScreen composes
 * the DS-exported page directly (the TagsScreen pattern), with
 * no per-page host module.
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
