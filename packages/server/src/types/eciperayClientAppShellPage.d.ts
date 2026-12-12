/**
 * Server-side type boundary for `@eciperay/client/AppShellPage`
 * (#995 rewire fix).
 *
 * The server renders the host AppShellPage (the @eciperay/client
 * copy) in its SSR shell, but it cannot typecheck against the real
 * module: that module re-exports @spudly/ui v17 (the client's DS
 * line, while this package pins v11), whose type graph pulls in
 * react-native's generated global fetch declarations
 * (HeadersInit_ / Request / URLSearchParams in
 * react-native/src/types/globals.d.ts). Those globals are
 * incompatible with this package's Node (undici-types) fetch
 * globals, so importing the real module made every fetch-typed
 * file in this package fail typecheck (44 errors on PR #1118,
 * none of them in files the rewire touched).
 *
 * This declaration mirrors — structurally, for exactly the fields
 * the server supplies and reads — the AppShellPage data contract
 * (AppShellPageProps and the AppTopBar / BigFooter / SearchHelp
 * shapes it aliases in @spudly/ui 17.2.0). It is used ONLY by the
 * typecheck program (tsconfig.typecheck.json maps the specifier
 * here); runtime resolution is untouched — Jest's moduleNameMapper
 * and the SSR esbuild bundle resolve the real client source, and
 * the server render tests exercise the real component. Keep this
 * mirror in step with the DS page's props when the shell data
 * changes.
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
  search?: AppShellPageSearch | null;
  actions?: AppShellPageAction[];
  footer?: AppShellPageFooter;
  children: ReactNode;
};

export declare function AppShellPage(props: AppShellPageProps): JSX.Element;
