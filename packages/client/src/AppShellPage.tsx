import type {FC} from 'react';
import {
  AppShellPage as AppShellPageView,
  type AppShellPageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so host modules (web's
// AppShell, useShellBannerProps, useFeedbackBubbleProps, the app
// package's TabNavigator, searchHelpContent, and the server's SSR
// shell modules) take them from @eciperay/client instead of
// @spudly/ui directly (#1033). The server still pins @spudly/ui
// ^11 for not-yet-migrated pages, but its shell is this host copy
// (#995), which cleared the last consumer blocking the DS
// original's deletion (design-system #1162).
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
  AppShellPageTabBarPresentation,
  AppShellPageTabBarTab,
  AppShellPageTabBarTabType,
} from '@spudly/ui';

/**
 * AppShellPage (#995, DS #1137 migration): the routed app shell and its
 * ONLY host module (Stephen, 2026-12-09) — it lives in @eciperay/client
 * (#1033) with fixtures, stories, and test beside it; web's AppShell and
 * the app's TabNavigator consume it from there. Its DS widgets are not
 * package exports, so per the AddRecipeMenuPage (#992) / AiSessionPage
 * (#994) pattern it delegates to the DS-exported view, passing props
 * straight through, and re-exports the types hosts consume.
 */
export const AppShellPage: FC<AppShellPageProps> = props => {
  return <AppShellPageView {...props} />;
};
