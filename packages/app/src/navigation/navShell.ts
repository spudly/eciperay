import type {
  AppShellPageTabBarTab,
  AppShellPageTabBarTabType,
} from '@eciperay/client';

// The shared native nav model (#1057, design-system #1178 split 2):
// sections cross to the DS shell as DATA — identity (`id`, the tab
// route name the host's selection callback reports), the DS-owned
// section `type` (the icon contract — the shell picks the glyph and
// the theme ink; the host never supplies an icon or a tint), and the
// label. Conditional sections (Feedback, gated on the feedback
// shortcut + a PostHog key) are simply present/absent in the array;
// visibility logic stays host-side. A tab's badge crosses the
// same way (DS #1310, in @spudly/ui 23): the host supplies a short
// formatted count string per tab id and the DS renders it as the
// shared Badge pill on the tab item — the host never renders its
// own badge (the boundary rule), and a tab with no badge entry
// renders badge-free, exactly as before.
export const shellTabs = (
  showFeedbackTab: boolean,
  badges?: Readonly<Partial<Record<string, string>>>,
): AppShellPageTabBarTab[] => {
  const withBadge = (tab: {
    id: string;
    type: AppShellPageTabBarTabType;
    label: string;
  }): AppShellPageTabBarTab => {
    const badge = badges?.[tab.id];
    return badge === undefined ? tab : {...tab, badge};
  };
  const tabs: AppShellPageTabBarTab[] = [
    withBadge({id: 'Home', type: 'home', label: 'Home'}),
    withBadge({id: 'Recipes', type: 'recipes', label: 'Recipes'}),
    withBadge({id: 'Meals', type: 'meals', label: 'Meals'}),
    withBadge({id: 'Add', type: 'add', label: 'Add'}),
  ];
  if (showFeedbackTab) {
    tabs.push(withBadge({id: 'Feedback', type: 'feedback', label: 'Feedback'}));
  }
  tabs.push(withBadge({id: 'Profile', type: 'profile', label: 'Profile'}));
  return tabs;
};

// Immersive surfaces (#1181 presentation): a full-screen deep flow
// with NO tab selected and NO tab bar, exited through the surface's
// own host callbacks (cook mode's Done / cook-log flow, the deck's
// close control). CookingMode and MealCookingMode are the issue's
// named adopters; DiscoveryDeck already models itself the same way
// (full-screen, self-closing), so it joins them rather than sitting
// over a selected tab.
const IMMERSIVE_ROUTE_NAMES: ReadonlySet<string> = new Set([
  'CookingMode',
  'MealCookingMode',
  'DiscoveryDeck',
]);

// Drill surfaces: a pushed surface inside a section takes the DS
// contextual header (back + title as data) instead of a per-screen
// library title. The titles are the ones the native-stack headers
// carried before this adoption (RecipeDetail's blank library title
// becomes the web shell's contextual title, "Recipe"). The DS
// contextual-header contract carries share/favorite actions only —
// drill surfaces whose actions are neither keep them in-page, as
// RecipeDetail already does through its DS page.
const DRILL_TITLES: Readonly<Record<string, string>> = {
  SharedWithMe: 'Shared with me',
  RecipeDetail: 'Recipe',
  EditRecipe: 'Edit Recipe',
  TweakAi: 'Tweak',
  EditVersion: 'Edit Draft',
  MealDetail: 'Meal',
  MealEdit: 'Edit meal',
  MealPlanDetail: 'Meal plan',
  MealPlanEdit: 'Edit plan',
  ShoppingList: 'Shopping list',
  ManualEntry: 'Manual Entry',
  ImportUrl: 'Import from URL',
  ImportImage: 'Import from Image',
  ImportText: 'Import from Text',
  GenerateAi: 'Generate',
  ImportReview: 'Review Import',
  Tags: 'Tags',
  AdminUsers: 'Users',
};

// Each tab stack's root route: the surface the tab opens on. A
// stack showing its root is a tab surface (standard presentation,
// no contextual header); anything pushed above it is a drill.
const STACK_ROOT_ROUTE_NAMES: ReadonlySet<string> = new Set([
  'RecipesList',
  'MealsHub',
  'AddScreen',
  'ProfileHome',
]);

// The minimal navigation-state shape the shell derivation reads —
// the tab navigator's state as react-navigation carries it on the
// root route, with each tab route's nested stack state attached.
export type ShellTabState = {
  index?: number;
  routes: {
    name: string;
    state?: {
      index?: number;
      // Route params ride along (#881) so the shell can know WHICH
      // recipe a RecipeDetail drill is showing — the slim bar's
      // favorite action is per-recipe. Only `recipeId` is read;
      // other routes' params stay opaque to the shell.
      routes: {name: string; params?: {recipeId?: string}}[];
    };
  }[];
};

export type ShellSurface = {
  // The active tab's route name — the value `activeTabId` names in
  // the standard presentation; null while immersive (no tab is
  // selected) or before the tab state exists.
  activeTabId: string | null;
  presentation: 'standard' | 'immersive';
  // The contextual header's title for a drill surface, or null when
  // the shell shows no contextual header (tab roots, single-screen
  // tabs, immersive surfaces).
  drillTitle: string | null;
  // The route the contextual header's back control returns to: the
  // route below the drill surface in its stack. Null when there is
  // no drill surface to go back from.
  backRouteName: string | null;
  // The recipe the active drill surface is showing, when it is a
  // RecipeDetail (#881): the slim bar's favorite action saves and
  // unsaves THIS recipe, so the shell needs its id, not just its
  // title. Null on every other surface, and on a RecipeDetail
  // whose route carries no recipeId param.
  detailRecipeId: string | null;
  // The tab root's route name when the surface IS a tab root (a
  // stack showing its root route, or a single-screen tab), else
  // null. The shell renders a registered root header (#1311) only
  // on a tab root — never on a drill or immersive surface, whose
  // stacks keep their root screen (and its registration) mounted
  // underneath.
  rootRouteName: string | null;
};

// Derive the shell's presentation from the tab navigation state:
// which tab is active, whether its surface is a tab root, a drill,
// or an immersive flow, and where its back control lands. Pure —
// the navigator feeds it the live state and renders the result as
// AppShellPage data.
export const deriveShellSurface = (
  tabState: ShellTabState | undefined,
): ShellSurface => {
  const standard: ShellSurface = {
    activeTabId: null,
    presentation: 'standard',
    drillTitle: null,
    backRouteName: null,
    detailRecipeId: null,
    rootRouteName: null,
  };
  if (!tabState || tabState.routes.length === 0) {
    return standard;
  }
  const activeTab =
    tabState.routes[tabState.index ?? 0] ?? tabState.routes[0];
  /* istanbul ignore next -- the empty-routes guard above returns first, so routes[0] always exists here */
  if (!activeTab) {
    return standard;
  }
  const nested = activeTab.state;
  if (!nested || nested.routes.length === 0) {
    // A single-screen tab (Home, Feedback): the tab itself is the
    // surface — standard presentation, no contextual header.
    return {...standard, activeTabId: activeTab.name, rootRouteName: activeTab.name};
  }
  const nestedIndex = nested.index ?? nested.routes.length - 1;
  const surface = nested.routes[nestedIndex];
  if (!surface) {
    return {...standard, activeTabId: activeTab.name};
  }
  if (IMMERSIVE_ROUTE_NAMES.has(surface.name)) {
    return {
      activeTabId: null,
      presentation: 'immersive',
      drillTitle: null,
      backRouteName: null,
      detailRecipeId: null,
      rootRouteName: null,
    };
  }
  if (STACK_ROOT_ROUTE_NAMES.has(surface.name) || nestedIndex === 0) {
    return {...standard, activeTabId: activeTab.name, rootRouteName: surface.name};
  }
  return {
    activeTabId: activeTab.name,
    presentation: 'standard',
    drillTitle: DRILL_TITLES[surface.name] ?? null,
    backRouteName: nested.routes[nestedIndex - 1]?.name ?? null,
    detailRecipeId:
      surface.name === 'RecipeDetail'
        ? (surface.params?.recipeId ?? null)
        : null,
    rootRouteName: null,
  };
};
