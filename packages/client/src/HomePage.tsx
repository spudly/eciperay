import {
  HomePage as HomePageView,
  type HomePageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules
// that consume them — native's HomeScreen, the page's
// dedicated test, the story fixtures, and the stories — take
// them from @eciperay/client instead of @spudly/ui directly.
export type {
  HomePageCookLogForm,
  HomePageCookLogFormValues,
  HomePageProps,
  HomePageRecipe,
} from '@spudly/ui';

/**
 * HomePage (#1001, DS #1137 migration): Eciperay's home view —
 * the hero heading and subtitle, the three navigation actions
 * (browse / add / shared-with-me), and the recently-viewed
 * recipe list with its loading skeleton and empty states.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: native's HomeScreen
 * renders this module imported from @eciperay/client instead
 * of importing the page from @spudly/ui directly. (Web has no
 * HomePage consumer left: its `/` route renders the unified
 * landing page since #832, so no web rewiring applies.)
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and EditRecipePage, #998):
 * @spudly/ui exports pages only from its root, and the DS
 * HomePage's widgets and views (BigFooterShell, Button,
 * CenteredText, LoadingScope, LoadingCardRow, Col,
 * ScreenContainer, Text, Thumbnail, RatingForm, and the shared
 * RecipeRow — design-system `main`
 * src/pages/eciperay/HomePage.tsx) live at internal DS paths
 * and only the DS page itself may compose them. Each is
 * genuinely reused across many DS pages, so per the issue's
 * step 2 they stay behind the DS page export. So this host
 * copy delegates to the DS-exported HomePage view, passing the
 * copy strings, the recently-viewed rows, the log-cook callback
 * and cook-log form data (#930), the loading flag, the
 * optional lead image (#852), the navigation hrefs, and the
 * footer straight through, and re-exports the prop types host
 * modules consume. Behavior is exactly the DS page's. The full
 * inlined copy can replace this delegation unchanged once the
 * DS exports the widgets from the package root and this host
 * bumps @spudly/ui.
 */
export function HomePage(props: HomePageProps) {
  return <HomePageView {...props} />;
}
