import {
  MealCookingModePage as MealCookingModePageView,
  type MealCookingModePageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules
// that consume them — native's MealCookingModeScreen, the
// page's dedicated test, the story fixtures, and the stories —
// take them from @eciperay/client instead of @spudly/ui
// directly.
export type {
  MealCookingModePageErrorProps,
  MealCookingModePageIngredients,
  MealCookingModePageProps,
  MealCookingModePageReadyProps,
  MealCookingModePageStep,
} from '@spudly/ui';

/**
 * MealCookingModePage (#1009, DS #1137 migration): the meal
 * cooking mode's view layer — controlled step progression
 * through a meal's combined cook-plan steps (step view-models,
 * `stepIndex`, and prev / next / done as bare callbacks), the
 * per-step scaled-ingredients panel (#919), and the error
 * state (#338) a host renders the moment its meal or cook-plan
 * query fails.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's
 * MealCookingModePage route page and native's
 * MealCookingModeScreen both render this module imported from
 * @eciperay/client instead of importing the page from
 * @spudly/ui directly. The hosts keep their data fetching,
 * step state, and navigation; the server does not consume it.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * FeedbackPage, #1000, and HomePage, #1001): @spudly/ui exports
 * pages only from its root, and the DS MealCookingModePage's
 * widgets and views (Col, FullScreenShell, Alert, Button,
 * ScreenContainer, StepOverlay, Text, ScaledIngredientsView,
 * and the shared StepNavControls — design-system `main`
 * src/pages/eciperay/MealCookingModePage.tsx) live at internal
 * DS paths and only the DS page itself may compose them. Each
 * is genuinely reused across many DS pages, so per the issue's
 * step 2 they stay behind the DS page export. So this host
 * copy delegates to the DS-exported MealCookingModePage view,
 * passing every prop straight through, and re-exports the prop
 * types host modules consume. Behavior is exactly the DS
 * page's. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the package
 * root and this host bumps @spudly/ui.
 */
export function MealCookingModePage(props: MealCookingModePageProps) {
  return <MealCookingModePageView {...props} />;
}
