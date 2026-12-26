import type {AppShellPageRootHeader} from '@eciperay/client';
import {createContext, useContext} from 'react';

// The tab-root header registration (#1057, DS #1311): a tab root
// screen (RecipesList first) registers its header as DATA — title,
// the expanding header search, and its toggles — with the
// TabNavigator, which renders it through the shell's root-header
// slot (AppShellPage's RootHeaderBar) instead of the screen keeping
// a react-navigation library header alive via setOptions. This is
// the setOptions pattern carried into the shared nav model: the
// screen owns the header's state (its one search state, its deck
// navigation), the shell owns the bar's rendering, and the library
// header retires (the boundary rule: no library default bar shows).
export type RootHeaderRegistration = {
  /** The tab route name the header belongs to (e.g. "Recipes"). */
  tabId: string;
  /** The root header data the shell renders on that tab's root. */
  header: AppShellPageRootHeader;
};

export type RootHeaderContextValue = {
  /** Register (or replace) the calling root's header; null clears it. */
  registerRootHeader: (registration: RootHeaderRegistration | null) => void;
};

export const RootHeaderContext =
  createContext<RootHeaderContextValue | null>(null);

// Screens outside a TabNavigator (tests, stories, the signed-out
// composition) have no shell to register with: registration is a
// no-op there, exactly as a missing navigation prop was before.
const NOOP_VALUE: RootHeaderContextValue = {
  registerRootHeader: () => undefined,
};

export const useRootHeaderRegistration = (): RootHeaderContextValue =>
  useContext(RootHeaderContext) ?? NOOP_VALUE;
