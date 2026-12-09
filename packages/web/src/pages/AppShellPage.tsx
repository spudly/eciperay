import {
  AppShellPage as AppShellPageView,
  type AppShellPageConsentBanner,
  type AppShellPageContextualHeader,
  type AppShellPageFeedbackBubble,
  type AppShellPageInstallBanner,
  type AppShellPageNavItem,
  type AppShellPageProps,
} from '@spudly/ui';

// Only the types a host module actually consumes are re-exported
// here (AppShell, useShellBannerProps, useFeedbackBubbleProps, and
// the story fixtures); the rest of the DS page's types
// (AppShellPageAction, AppShellPageNavItemKind,
// AppShellPageSearch, AppShellPageTabBar and its tab types) stay
// importable from @spudly/ui directly — the server, client, and
// app packages consume those and cannot import from this web
// package (see buildAppShellProps.ts: the server cannot import
// from the web package).
export type {
  AppShellPageConsentBanner,
  AppShellPageContextualHeader,
  AppShellPageFeedbackBubble,
  AppShellPageInstallBanner,
  AppShellPageNavItem,
  AppShellPageProps,
};

/**
 * AppShellPage (#995, DS #1137 migration): the routed app shell,
 * hosted locally so the web AppShell renders this host module
 * instead of importing the page from @spudly/ui directly.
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
