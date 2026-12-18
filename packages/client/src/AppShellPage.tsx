import type {FC, ReactNode} from 'react';
import {
  AppTopBar,
  type AppTopBarAction,
  type AppTopBarContextualHeader,
  type AppTopBarNavItem,
  type AppTopBarNavItemKind,
  type AppTopBarProps,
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
  /** The brand at the header's left: its label, home href, and optional mark. Omit for no standard header. */
  brand?: {label: string; href: string; mark?: BrandMarkName};
  /** The nav items, in display order. Omit for a brand-only header. */
  navItems?: AppShellPageNavItem[];
  /** The nav list's accessible name (e.g. "Eciperay sections"). */
  navLabel?: string;
  /** The active nav item's id, or null when no item is current. */
  activeItemId?: string | null;
  /** The contextual (slim) header data for detail routes (#974); when supplied, it replaces the standard header subject to the contextual bar's viewport rule. Omit or pass null for the standard header only. */
  contextualHeader?: AppShellPageContextualHeader | null;
  /** The header search as data (#542), rendered inside a search landmark. Omit or pass null for no search. */
  search?: AppShellPageSearch | null;
  /** The header actions at the bar's right, in display order. */
  actions?: AppShellPageAction[];
  /** A notice rendered above the content, with an optional recovery action. Omit for no notice. */
  notice?: {
    message: string;
    action?: {label: string; onPress: () => void};
  };
  /** The analytics consent banner as data (#879). Omit or pass null and no consent banner renders. */
  consentBanner?: AppShellPageConsentBanner | null;
  /** The mobile-app install banner as data (#879). Omit or pass null and no install banner renders. */
  installBanner?: AppShellPageInstallBanner | null;
  /** The bottom tab bar as data, including its optional immersive presentation (#1181). Omit or pass null for no tab bar. */
  tabBar?: AppShellPageTabBar | null;
  /** The floating feedback bubble as data plus the host's feedback form as its slot (#1046). Omit or pass null and no bubble renders. */
  feedbackBubble?: AppShellPageFeedbackBubble | null;
  /** The page footer data (#410): one footer object supplied by the host. Omit for no footer band. */
  footer?: BigFooterData;
  /** The content slot's reload callback, forwarded to the lazy content slot. Omit for no reload affordance. */
  onReload?: () => void;
  /** A finer content-slot key than the default active-item key, for hosts whose routes need one. */
  contentKey?: string;
  /** The host's current page, rendered through the shell's content slot. */
  children: ReactNode;
};

/**
 * AppShellPage (#995, DS #1137 migration): the routed app shell and its
 * ONLY host module — the full implementation is copied from the DS page
 * source (the last published @spudly/ui 18 source, including the #1181
 * immersive tab-bar presentation) into @eciperay/client, so the DS
 * original (already deleted in @spudly/ui 19, design-system #1162) is
 * no longer needed and eciperay can bump to ui19.
 */
/**
 * Dependent views, per the issue's scope step 2 — every one stays
 * behind the @spudly/ui package-root export (all verified root
 * exports in @spudly/ui 18, and none is AppShellPage itself):
 * - BigFooterShell, AppTopBar, ContextualTopBar, Row, ScreenContainer,
 *   Button: DS widgets, composed from the root export.
 */
/**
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
  // The standard header's props, built once before the render so the
  // header choice below stays a single two-way branch (the contextual
  // bar receives the same props as its `standard` fallback): no brand
  // means no standard header at any width.
  const standard: AppTopBarProps | null =
    brand === undefined
      ? null
      : {
          brand,
          navItems: navItems ?? [],
          activeItemId: activeItemId ?? null,
          ...(navLabel === undefined ? null : {navLabel}),
          ...(search === undefined ? null : {search}),
          ...(actions === undefined ? null : {actions}),
        };
  return (
    <BigFooterShell footer={footer} scrollMode="content">
      <ScreenContainer>
        {installBanner ? (
          <InstallBannerView {...installBanner} pinning="flow" />
        ) : null}
        {contextualHeader ? (
          <ContextualTopBar header={contextualHeader} standard={standard} />
        ) : standard ? (
          <AppTopBar {...standard} />
        ) : null}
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
