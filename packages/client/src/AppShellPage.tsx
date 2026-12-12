import {
  AppShellPage as AppShellPageView,
  type AppShellPageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so host modules (web's
// AppShell, useShellBannerProps, useFeedbackBubbleProps, the app
// package's TabNavigator, this package's searchHelpContent, and
// the story fixtures) take them from @eciperay/client instead of
// @spudly/ui directly (#1033). Exception: the server package's SSR
// shell modules keep importing from @spudly/ui — the server pins
// the ^11 line while this package delegates to the ^17 line.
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
} from '@spudly/ui';

/**
 * AppShellPage (#995, DS #1137 migration): the routed app shell —
 * the page's ONLY host module (Stephen, 2026-12-09: one host copy
 * per migrated page), in @eciperay/client (#1033) with its
 * fixtures, stories, and test beside it. It follows the pattern
 * for DS pages whose widgets/views are not package exports (see
 * AddRecipeMenuPage #992, AiSessionPage #994): the DS page's
 * widgets live at internal DS paths, so this copy delegates to
 * the DS-exported view, passing host-composed props through.
 */
export function AppShellPage(props: AppShellPageProps) {
  return <AppShellPageView {...props} />;
}
