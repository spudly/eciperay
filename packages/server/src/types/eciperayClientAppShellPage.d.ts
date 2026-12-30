/**
 * Server-side type boundary for `@eciperay/client/AppShellPage`
 * (#995 rewire fix).
 *
 * The server renders the host AppShellPage (the @eciperay/client
 * copy) in its SSR shell, but it cannot typecheck against the real
 * module: that module re-exports @spudly/ui v23 (the client's DS
 * line), whose type graph pulls in react-native's generated global
 * fetch declarations (HeadersInit_ / Request / URLSearchParams in
 * react-native/src/types/globals.d.ts). Those globals are
 * incompatible with this package's Node (undici-types) fetch
 * globals, so importing the real module made every fetch-typed
 * file in this package fail typecheck (44 errors on PR #1118,
 * none of them in files the rewire touched).
 *
 * This declaration mirrors — structurally, for exactly the fields
 * the server supplies and reads — the AppShellPage data contract
 * (AppShellPageProps and the AppTopBar / BigFooter / SearchHelp
 * shapes it aliases in @spudly/ui 23.0.0, as re-exported by the
 * client's AppShellPage module). It is used ONLY by the typecheck
 * program (tsconfig.typecheck.json maps the specifier here);
 * runtime resolution is untouched — Jest's moduleNameMapper and
 * the SSR esbuild bundle resolve the real client source, and the
 * server render tests exercise the real component. Keep this
 * mirror in step with the DS page's props when the shell data
 * changes. (Mirror refreshed for the v23 contract in #1450: the
 * contextual/root headers, notice, consent/install banners, tab
 * bar, and feedback bubble props the shell gained since the v17
 * mirror were missing here. DS-branded unions — BrandMarkName,
 * IconName, the footer store/icon enums — stay widened to string,
 * as the nav-item kind already was: the mirror names data shapes,
 * not DS symbol identities.)
 */
import type {JSX, ReactNode} from 'react';

export type AppShellPageNavItemKind = string;

export type AppShellPageNavItem = {
  id: string;
  label: string;
  href: string;
  kind?: AppShellPageNavItemKind;
  avatarName?: string;
  avatarSrc?: string;
};

export type AppShellPageAction =
  | {id: string; label: string; href: string; onPress?: never}
  | {
      id: string;
      label: string;
      onPress: () => void;
      href?: never;
      icon?: string;
    };

export type AppShellPageSearchHelp = {
  label: string;
  title: string;
  intro?: string;
  entries: {syntax: string; description: string}[];
};

export type AppShellPageSearch = {
  label: string;
  placeholder?: string;
  value: string;
  onValueChange: (value: string) => void;
  searchHelp?: AppShellPageSearchHelp;
  onSubmit: () => void;
};

export type AppShellPageContextualHeader = {
  title: string;
  back:
    | {label?: string; href: string; onPress?: never}
    | {label?: string; onPress: () => void; href?: never};
  share?: {onPress: () => void; accessibilityLabel?: string};
  favorite?: {
    isFavorite: boolean;
    onPress: () => void;
    accessibilityLabel?: string;
  };
};

export type AppShellPageRootHeaderToggle = {
  id: string;
  label: string;
  onPress: () => void;
  icon?: string;
  selected?: boolean;
};

export type AppShellPageRootHeader = {
  title: string;
  search?: AppShellPageSearch | null;
  toggles?: AppShellPageRootHeaderToggle[];
};

export type AppShellPageConsentBanner = {
  messageBeforeLink: string;
  linkLabel: string;
  linkHref: string;
  messageAfterLink?: string;
  onAccept: () => void;
  onDecline: () => void;
  acceptLabel?: string;
  declineLabel?: string;
};

export type AppShellPageInstallBanner = {
  message: string;
  links: {label: string; href: string}[];
  onDismiss: () => void;
  dismissAriaLabel?: string;
  pinning?: 'container' | 'viewport' | 'flow';
};

export type AppShellPageTabBarPresentation = string;

export type AppShellPageTabBarTabType = string;

export type AppShellPageTabBarTab = {
  id: string;
  type?: string;
  label: string;
  accessibilityLabel?: string;
  badge?: string;
};

export type AppShellPageTabBar = {
  tabs: AppShellPageTabBarTab[];
  activeTabId: string | null;
  onTabSelect: (tabId: string) => void;
  label?: string;
  presentation?: string;
  immersiveContent?: ReactNode;
};

export type AppShellPageFeedbackBubble = {
  open: boolean;
  onToggle: () => void;
  label?: string;
  children?: ReactNode;
};

export type AppShellPageFooter = {
  brand: {label: string; href: string; mark?: string};
  columns: {
    title: string;
    links: {label: string; href: string}[];
  }[];
  storeLinks: {label: string; href: string; store: string}[];
  socialLinks: {label: string; href: string; icon: string}[];
};

export type AppShellPageProps = {
  brand?: {label: string; href: string; mark?: string};
  navItems?: AppShellPageNavItem[];
  navLabel?: string;
  activeItemId?: string | null;
  contextualHeader?: AppShellPageContextualHeader | null;
  rootHeader?: AppShellPageRootHeader | null;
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
  footer?: AppShellPageFooter;
  onReload?: () => void;
  contentKey?: string;
  children: ReactNode;
};

export declare function AppShellPage(props: AppShellPageProps): JSX.Element;
