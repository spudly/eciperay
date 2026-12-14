import {
  MealsHubPage as MealsHubPageView,
  type MealsHubPageProps,
} from '@spudly/ui';

// Every DS page type the package root exports is re-exported
// here so the host modules that consume them — web's
// MealsHubPage route page, native's MealsHubScreen, the
// page's dedicated test, the story fixtures, and the
// stories — take them from @eciperay/client instead of
// @spudly/ui directly. All the DS page types are package
// root exports in the pinned @spudly/ui (MealsHubPageProps,
// MealsHubPageMeal, MealsHubPageTab, and MealPlansPageItem),
// so no host module needs to derive a shape from the props
// and no new type name is invented here.
export type {
  MealPlansPageItem,
  MealsHubPageMeal,
  MealsHubPageProps,
  MealsHubPageTab,
} from '@spudly/ui';

/**
 * MealsHubPage (#1014, DS #1137 migration): the meals hub's
 * view layer — the pinned hub chrome (the "Meals" heading
 * over the Meals / Meal plans tab bar), the meals tab (the
 * New meal create action and the meal rows as link cards
 * with their host-composed subtitles and per-row Delete
 * actions), the plans tab (the pinned chrome over the plans
 * list with its New meal plan action, rendered as the hub's
 * root under that chrome, never nested in a scrolling
 * container), the empty states for both lists, and the
 * loading skeletons (#278: exactly 3 dummy rows on the
 * active tab while the hub chrome and create action stay
 * rendered). The tab switch is reported as an intent
 * (`onSelectTab`); the active tab is the host's state.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09:
 * one host copy per migrated page) — it lives in
 * @eciperay/client (the shared package both hosts already
 * depend on), with its fixtures, stories, and test beside
 * it, once. There is no second copy in either host package:
 * web's MealsHubPage route page and native's MealsHubScreen
 * both render this module imported from @eciperay/client
 * instead of importing the page from @spudly/ui directly.
 * The hosts keep their meals/plans queries, delete
 * mutations, active-tab state, and navigation; the server
 * does not consume it.
 *
 * This host page follows the repo's established pattern for
 * DS pages whose widgets are not package exports (see
 * FeedbackPage, #1000, MealCookingModePage, #1009,
 * MealDetailPage, #1010, MealFormPage, #1011,
 * MealPlanDetailPage, #1012, and MealPlanFormPage, #1013):
 * @spudly/ui exports pages only from its root, and the DS
 * MealsHubPage composes DS widgets, views, and context at
 * internal DS paths, none a package root export in the
 * published @spudly/ui this host pins, each genuinely
 * reused across many DS pages, so per the issue's step 2
 * they stay behind the DS page export:
 * - BigFooterShell (+ BigFooterData type) — widgets/content/BigFooter
 * - Button — widgets/actions/Button
 * - EmptyState — views/shared/EmptyState
 * - LoadingScope — contexts/LoadingScope
 * - Col — widgets/layout/Col
 * - PinnedHeaderShell — widgets/layout/PinnedHeaderShell
 * - LoadingActionCardRow — widgets/feedback/LoadingActionCardRow
 * - ScreenContainer — widgets/layout/ScreenContainer
 * - Tabs — widgets/actions/Tabs
 * - Text — widgets/data/Text
 * - TextActionCardRow — widgets/content/TextActionCardRow
 * - MealsHubPlansSection (the former MealPlansPage's
 *   rendering, inlined into the hub at that page's removal,
 *   DS #1145; internal composition only, never exported)
 * So this host copy delegates to the DS-exported
 * MealsHubPage view, passing every prop straight through,
 * and re-exports the prop types host modules consume.
 * Behavior is exactly the DS page's — including its footer
 * ownership on both tabs and its loading contract, which
 * both hosts' screens rely on. The full inlined copy can
 * replace this delegation unchanged once the DS exports
 * the widgets from the package root and this host bumps
 * @spudly/ui.
 */
export function MealsHubPage(props: MealsHubPageProps) {
  return <MealsHubPageView {...props} />;
}
