import type {FC, ReactNode} from 'react';
import {
  AppTopBar,
  ContextualTopBar,
  RootHeaderBar,
} from '@spudly/ui/widgets/layout/AppTopBar';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import type {AppTopBarAction, AppTopBarContextualHeader, AppTopBarNavItem, AppTopBarNavItemKind, AppTopBarProps, AppTopBarRootHeader, AppTopBarRootHeaderToggle, AppTopBarSearch} from '@spudly/ui/widgets/layout/AppTopBar';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import type {BrandMarkName} from '@spudly/ui/icons/BrandMark';
import {ConsentBannerView} from '@spudly/ui/views/shared/ConsentBannerView';
import {FeedbackBubbleView} from '@spudly/ui/views/shared/FeedbackBubbleView';
import {InstallBannerView} from '@spudly/ui/views/shared/InstallBannerView';
import {LazySlot} from '@spudly/ui/views/shared/LazySlot';
import {StatusMessage} from '@spudly/ui/views/shared/StatusMessage';
import {TabBarView} from '@spudly/ui/views/shared/TabBarView';
import type {ConsentBannerViewProps} from '@spudly/ui/views/shared/ConsentBannerView';
import type {FeedbackBubbleViewProps} from '@spudly/ui/views/shared/FeedbackBubbleView';
import type {InstallBannerViewProps} from '@spudly/ui/views/shared/InstallBannerView';
import type {TabBarViewPresentation, TabBarViewProps, TabBarViewTab, TabBarViewTabType} from '@spudly/ui/views/shared/TabBarView';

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
export type AppShellPageRootHeader = AppTopBarRootHeader;
export type AppShellPageRootHeaderToggle = AppTopBarRootHeaderToggle;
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
  /** The tab root's header as data (#1057, DS #1311): the DS root header bar (title + expanding search + toggles) the shell renders on a tab root, so the host retires the navigation library's header there. Rendered only when no contextual header is supplied. Omit or pass null for no root header. */
  rootHeader?: AppShellPageRootHeader | null;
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
 * AppShellPage (#995, DS #1137): the routed app shell, copied in full
 * from the DS page source (last @spudly/ui 18, incl. #1181 immersive
 * tab-bar) into @eciperay/client as its ONLY host module, so the DS
 * original (deleted in @spudly/ui 19, #1162) is no longer needed.
 * Dependent views stay behind the @spudly/ui root export, none copied:
 * BigFooterShell, AppTopBar, ContextualTopBar, Row, ScreenContainer,
 * Button, LazySlot, StatusMessage, ConsentBannerView, FeedbackBubbleView,
 * InstallBannerView, TabBarView.
 */
export const AppShellPage: FC<AppShellPageProps> = ({
  brand,
  contextualHeader,
  rootHeader,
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
        ) : rootHeader ? (
          <RootHeaderBar header={rootHeader} />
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
