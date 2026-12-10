import {
  AppShellPage as AppShellPageView,
  type AppShellPageAction,
  type AppShellPageConsentBanner,
  type AppShellPageContextualHeader,
  type AppShellPageFeedbackBubble,
  type AppShellPageInstallBanner,
  type AppShellPageNavItem,
  type AppShellPageNavItemKind,
  type AppShellPageProps,
  type AppShellPageSearch,
  type AppShellPageTabBar,
  type AppShellPageTabBarTab,
  type AppShellPageTabBarTabType,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules that
// consume them — web's AppShell, useShellBannerProps, and
// useFeedbackBubbleProps, the app package's TabNavigator (the nav
// item kind), this package's own searchHelpContent (the search
// type), and the story fixtures — take them from @eciperay/client
// instead of @spudly/ui directly (#1033). The one deliberate
// exception is the server package: its SSR shell modules
// (buildAppShellProps, renderRecipes, renderPublicRecipe) keep
// importing the DS page and its types from @spudly/ui, because the
// server pins the @spudly/ui ^11 line while this package delegates
// to the ^17 line.
export type {
  AppShellPageAction,
  AppShellPageConsentBanner,
  AppShellPageContextualHeader,
  AppShellPageFeedbackBubble,
  AppShellPageInstallBanner,
  AppShellPageNavItem,
  AppShellPageNavItemKind,
  AppShellPageProps,
  AppShellPageSearch,
  AppShellPageTabBar,
  AppShellPageTabBarTab,
  AppShellPageTabBarTabType,
};

/**
 * AppShellPage (#995, DS #1137 migration): the routed app shell.
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (#1033, the shared package both hosts already depend on), with
 * its fixtures, stories, and test beside it, once. Web's AppShell
 * renders this module imported from @eciperay/client, and the app
 * package's TabNavigator takes its nav-item-kind type from here;
 * there is no second copy in either host package.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets and views are not package exports (see
 * AddRecipeMenuPage, #992, and AiSessionPage, #994): @spudly/ui
 * exports pages only from its root, and the DS AppShellPage's
 * widgets and views (BigFooterShell, AppTopBar, ContextualTopBar,
 * ScreenContainer, Row, Button, LazySlot, StatusMessage,
 * ConsentBannerView, InstallBannerView, TabBarView, and
 * FeedbackBubbleView — design-system `main`
 * src/pages/eciperay/AppShellPage.tsx) live at internal DS paths
 * and only the DS page itself may compose them. So this host
 * copy delegates to the DS-exported AppShellPage view, passing
 * the host-composed brand, nav, search, actions, banners,
 * feedback bubble, footer, and page content straight through,
 * and re-exports the types host modules consume. Behavior is
 * exactly the DS page's. The full inlined copy can replace this
 * delegation unchanged once the DS exports the widgets from the
 * package root and this host bumps @spudly/ui.
 */
export function AppShellPage(props: AppShellPageProps) {
  return <AppShellPageView {...props} />;
}
