import type {FC, ReactNode} from 'react';
import {
  AppTopBar,
  type AppTopBarAction,
  type AppTopBarContextualHeader,
  type AppTopBarNavItem,
  type AppTopBarNavItemKind,
  type AppTopBarSearch,
  BigFooterShell,
  type BigFooterData,
  type BrandMarkName,
  Button,
  ConsentBannerView,
  type ConsentBannerViewProps,
  ContextualTopBar,
  FeedbackBubbleView,
  type FeedbackBubbleViewProps,
  InstallBannerView,
  type InstallBannerViewProps,
  LazySlot,
  Row,
  ScreenContainer,
  StatusMessage,
  TabBarView,
  type TabBarViewPresentation,
  type TabBarViewProps,
  type TabBarViewTab,
  type TabBarViewTabType,
} from '@spudly/ui';

// Every DS page type is re-exported here so host modules (web's
// AppShell, useShellBannerProps, useFeedbackBubbleProps, the app
// package's TabNavigator, searchHelpContent, and the server's SSR
// shell modules) take them from @eciperay/client instead of
// @spudly/ui directly (#1033).
export type AppShellPageAction = AppTopBarAction;
export type AppShellPageConsentBanner = ConsentBannerViewProps;
export type AppShellPageContextualHeader = AppTopBarContextualHeader;
export type AppShellPageFeedbackBubble = FeedbackBubbleViewProps;
export type AppShellPageInstallBanner = InstallBannerViewProps;
export type AppShellPageNavItem = AppTopBarNavItem;
export type AppShellPageNavItemKind = AppTopBarNavItemKind;
export type AppShellPageSearch = AppTopBarSearch;
export type AppShellPageTabBar = TabBarViewProps;
export type AppShellPageTabBarPresentation = TabBarViewPresentation;
export type AppShellPageTabBarTab = TabBarViewTab;
export type AppShellPageTabBarTabType = TabBarViewTabType;

export type AppShellPageProps = {
  brand?: {label: string; href: string; mark?: BrandMarkName};
  navItems?: AppShellPageNavItem[];
  navLabel?: string;
  activeItemId?: string | null;
  contextualHeader?: AppShellPageContextualHeader | null;
  search?: AppShellPageSearch | null;
  actions?: AppShellPageAction[];
  notice?: {
    message: string;
    action?: {label: string; onPress: () => void};
  };
  consentBanner?: AppShellPageConsentBanner | null;
  installBanner?: AppShellPageInstallBanner | null;
  tabBar?: AppShellPageTabBar | null;
  feedbackBubble?: AppShellPageFeedbackBubble | null;
  footer?: BigFooterData;
  onReload?: () => void;
  contentKey?: string;
  children: ReactNode;
};

/**
 * AppShellPage (#995, DS #1137 migration): the routed app shell and its
 * ONLY host module — the full implementation is copied from the DS page
 * source (the last published @spudly/ui 18 source, including the #1181
 * immersive tab-bar presentation) into @eciperay/client, so the DS
 * original (already deleted in @spudly/ui 19, design-system #1162) is
 * no longer needed and eciperay can bump to ui19.
 *
 * Dependent views, per the issue's scope step 2 — every one stays
 * behind the @spudly/ui package-root export (all verified root
 * exports in @spudly/ui 18, and none is AppShellPage itself):
 * - BigFooterShell, AppTopBar, ContextualTopBar, Row, ScreenContainer,
 *   Button: DS widgets, composed from the root export.
 * - LazySlot, StatusMessage, ConsentBannerView, FeedbackBubbleView,
 *   InstallBannerView, TabBarView: DS shared views, composed from
 *   the root export (the DS's own root-export exceptions for the
 *   views its pages render).
 * No dependent view is copied into the host: each is genuinely
 * reused by other pages/views, so per step 2 it stays behind the
 * DS export.
 */
export const AppShellPage: FC<AppShellPageProps> = ({
  brand,
  contextualHeader,
  navItems,
  navLabel,
  activeItemId,
  search,
  actions,
  notice,
  consentBanner,
  installBanner,
  tabBar,
  feedbackBubble,
  footer,
  onReload,
  contentKey,
  children,
}) => {
  const immersiveContent =
    tabBar?.presentation === 'immersive' && tabBar.activeTabId === null
      ? tabBar.immersiveContent
      : undefined;
  const isImmersive = immersiveContent !== undefined;
  return (
    <BigFooterShell footer={footer} scrollMode="content">
      <ScreenContainer>
        {installBanner ? (
          <InstallBannerView {...installBanner} pinning="flow" />
        ) : null}
        {contextualHeader ? (
          <ContextualTopBar
            header={contextualHeader}
            standard={
              brand === undefined
                ? null
                : {
                    brand,
                    navItems: navItems ?? [],
                    activeItemId: activeItemId ?? null,
                    ...(navLabel === undefined ? null : {navLabel}),
                    ...(search === undefined ? null : {search}),
                    ...(actions === undefined ? null : {actions}),
                  }
            }
          />
        ) : brand === undefined ? null : (
          <AppTopBar
            brand={brand}
            navItems={navItems ?? []}
            activeItemId={activeItemId ?? null}
            {...(navLabel === undefined ? null : {navLabel})}
            {...(search === undefined ? null : {search})}
            {...(actions === undefined ? null : {actions})}
          />
        )}
        {notice ? (
          <Row middle between gap="l">
            <StatusMessage message={notice.message} />
            {notice.action ? (
              <Button onPress={notice.action.onPress}>
                {notice.action.label}
              </Button>
            ) : null}
          </Row>
        ) : null}
        <LazySlot
          key={contentKey ?? (isImmersive ? 'immersive' : (activeItemId ?? 'page'))}
          {...(onReload === undefined ? null : {onReload})}
        >
          {isImmersive ? immersiveContent : children}
        </LazySlot>
        {consentBanner ? <ConsentBannerView {...consentBanner} /> : null}
        {isImmersive ? null : tabBar ? <TabBarView {...tabBar} /> : null}
        {feedbackBubble ? (
          <FeedbackBubbleView {...feedbackBubble} />
        ) : null}
      </ScreenContainer>
    </BigFooterShell>
  );
};
