/**
 * RecipesPage (#1018, DS #1137 migration): the page's ONLY host module -
 * the full implementation is copied from the DS page source
 * (spudly/design-system src/pages/eciperay/RecipesPage.tsx, live main
 * 2026-12-24) into @eciperay/client so the DS original can be deleted
 * (step 5, owned by the design-system repo) and page changes no longer
 * wait on a DS release. This replaces the earlier thin wrapper that
 * re-exported the DS page from @spudly/ui/pages.
 * Dependent modules consumed only through this page's internal */

/* * scaffolding copied with it: BoundedList and useCatalogPagination
 * (DS src/pages/shared - internal page scaffolding, not exported
 * from any @spudly/ui subpath).
 * Genuinely reused pieces stay behind the DS exports: RecipeRow
 * (@spudly/ui/pages), CatalogHeader / EmptyState /
 * RecipeBrowseSwitcherView (@spudly/ui/views), BigFooterShell
 * (@spudly/ui/pages), and all widgets (@spudly/ui/widgets).
 */
/* eslint-disable max-lines -- single cohesive page component (own list, discovery, and filter state in one definition); splitting it would scatter one page across files (#902 T4) */
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {RecipeRow} from '@spudly/ui/pages/shared/recipeRow';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import type {RecipeBrowseModeLabels, RecipeBrowseModeValue} from '@spudly/ui/views/eciperay/RecipeBrowseSwitcherView';
import type {RecipeRowItem} from '@spudly/ui/pages/shared/recipeRow';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {AutocompletePicker} from '@spudly/ui/widgets/form/AutocompletePicker';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {DiscoveryCard} from '@spudly/ui/widgets/content/DiscoveryCard';
import {LoadingMediaRow} from '@spudly/ui/widgets/feedback/LoadingMediaRow';
import {MasonryGrid} from '@spudly/ui/widgets/layout/MasonryGrid';
import {RatingForm} from '@spudly/ui/widgets/form/RatingForm';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {ScrollSentinel} from '@spudly/ui/widgets/layout/ScrollSentinel';
import {SectionHeading} from '@spudly/ui/widgets/content/SectionHeading';
import {Spacer} from '@spudly/ui/widgets/layout/Spacer';
import {Thumbnail} from '@spudly/ui/widgets/data/Thumbnail';
import type {AutocompletePickerResult, AutocompletePickerSelectedItem} from '@spudly/ui/widgets/form/AutocompletePicker';
import type {DiscoveryCardAction} from '@spudly/ui/widgets/content/DiscoveryCard';
import {CatalogHeader} from '@spudly/ui/views/eciperay/CatalogHeader';
import {EmptyState} from '@spudly/ui/views/shared/EmptyState';
import {RecipeBrowseSwitcherView} from '@spudly/ui/views/eciperay/RecipeBrowseSwitcherView';
import {Fragment, useEffect, useRef} from 'react';
import type {FC, ReactNode} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import {isWeb} from 'tamagui';

import {BoundedList} from './BoundedList.js';
import {useCatalogPagination} from './useCatalogPagination.js';

/**
 * RecipesPage (#49 pilot; unified in #415): Eciperay's single
 * "Recipes" browse page as a controlled @spudly/ui page
 * component. The app keeps all state and business logic —
 * queries, filter state, mutations, navigation — and drives
 * this view entirely through props: filter values in, change
 * callbacks out, recipe view-models in, press callbacks out.
 * Nothing here imports an app package or fetches anything.
 * */

/* * Placement: page components live in src/pages and are exported
 * from the package root (#298) — pages are the package's only
 * exports. This component imports react-native's FlatList
 * (through BoundedList), so the root entry is a react-native
 * entry like the apps' own builds; the old rule that the root
 * must stay importable in plain Node is superseded.
 *
 * Unified browse (#415, companion to eciperay #409): this page
 * REPLACES the pre-#415 RecipesPage contract (a major change). */

/* * One page renders, in order, on one scroll surface:
 * 1. The user's own material — recipes they created plus
 *    recipes shared with them — under the caller-supplied
 *    `ownTitle` heading, with preferred placement (first).
 * 2. Public discovery content under the caller-supplied
 *    `discoveryTitle` heading, rendered through the same
 *    DiscoveryCard DiscoverPage uses, each card a real link to
 *    the recipe's permalink.
 * The discovery section is host-optional (#512): a host with */

/* * no discovery feed for a surface omits the discovery props
 * entirely and the section — heading, loading, error, and
 * empty rows alike — does not render at all.
 * DiscoverPage was removed in #784 once the app adopted this
 * page — RecipesPage is the one and only browse page.
 *
 * Filtering covers the unified collection through the search
 * query alone (#973 rework): the page renders NO filter UI —
 * the CatalogFiltersBar and its chooser were removed altogether */

/* * because the filters live inside the search query (the #611
 * syntax qualifiers: ingredient:, calories:, satiety:, sort:),
 * whose discoverability is carried by the header search's
 * syntax-help content. The page also renders NO search field
 * (#973): search lives in the header only (AppTopBar), and the
 * page's `search` / `onSearchChange` props remain the single
 * search state the header drives. The page does no searching
 * or filtering computation — the caller supplies both sections'
 * data already filtered by the one search state. */

/* *
 * Section independence: each section carries its own loading /
 * error / empty state, rendered as rows of the one list. A
 * failed or empty discovery load never hides the user's own
 * recipes, and a failed or empty own load never hides discovery
 * content. When the user has no own/shared recipes, the own
 * section collapses to its empty state rather than disappearing,
 * so the layout stays stable (Stephen's plan ruling, #415).
 * Section titles and empty-state copy are caller-supplied. */

/* *
 * Web discovery masonry (#1148, for eciperay #794 tranche
 * 4): on web, both variants render their discovery items
 * through the MasonryGrid widget with DiscoveryCard as the
 * rendered item, keyed by recipe id and in the host's ranked
 * order (the grid distributes round-robin — the page never
 * re-sorts or chunks). The discovery section's first-load
 * state on web is the grid's built-in skeleton, so loading
 * reads as masonry instead of list-shaped cards. On native, */

/* * both variants keep the list rendering below exactly. The
 * own section is untouched by this tranche.
 *
 * Own-library browse modes (#1140, for eciperay #794 tranche
 * 3): the host may group the own area (`ownSections` — one
 * heading per host-computed group instead of the flat list)
 * and drive a DS-owned browse-mode switcher (`browseMode` /
 * `onBrowseModeChange` / `browseModeLabels`, rendered above
 * the own section by RecipeBrowseSwitcherView). In the */

/* * ingredient mode the page renders the host's ingredient
 * picker slot (`ingredientPicker` — an AutocompletePicker-
 * shaped contract) under the switcher. Mode state,
 * persistence, grouping, and the ingredient filter itself all
 * stay host-side; the page renders data and reports
 * selections only, like every other contract here.
 *
 * Page title (#984): the signed-in variant takes the same
 * `title` prop the public variant always had, rendered as */

/* * the DS page heading (CatalogHeader) above the sections —
 * so the signed-in host passes its page heading as data
 * instead of styling its own `<h1>` from DS tokens in the
 * host (the eciperay#815 burn-down gap this closes). Absent,
 * no page heading renders in signed-in mode.
 *
 * Shared-with-me (#185, reshaped by #415): shared recipes are
 * no longer a separate screen or a separate section — they
 * render inside the own section, in the caller's order, and a */

/* * shared item is distinguishable by its caller-supplied
 * `badgeLabel` (see RecipesPageItem), rendered as a badge on
 * the row and folded into the row's accessible name. Created
 * recipes simply omit the badge. The #185 shared configuration
 * (a second host driving this component with shared-only data
 * and its own empty copy) is retired with the old contract; a
 * host can still pass the shared screen's copy through
 * `ownEmptyTitle` / `ownEmptyBody`.
 * */

/* * The composition mirrors the app's RecipesListView (spudly/eciperay
 * packages/app), including its two layout regressions kept as
 * structural rules:
 * - #188: the list is the shared BoundedList (#119), bounded to
 *   the fixed `list` shell with `flex: 1` — its own styling,
 *   owned by BoundedList — and the list header (the #852 lead
 *   image, when supplied) scrolls with the recipes instead of
 *   pinning above a sliver of list. The list stays mounted while either
 *   section loads; each section's loading state renders as */

/* *   that section's rows in the list — skeleton rows, never as
 *   a tree swap (#278, tranche 4: the centered-Spinner pattern
 *   is deleted; a loading section renders exactly 3 dummy
 *   rows in its own row shape — MediaRow-shaped card bones for
 *   the own section, DiscoveryCards in their loading state
 *   for discovery and the public catalog — and a section's
 *   next-page fetch renders the same dummy rows where the
 *   incoming rows will land).
 * - #162: search uses the DS SearchField as-is (in the header */

/* *   since #973 — this page renders no search field). No
 *   lineHeight is set on any glyph or text in this file — the
 *   SearchField's own glyph box is the containment for that
 *   failure (see SearchField.tsx).
 *
 * Per-row cook-log form (`cookLogForm`, #687): the one
 * expanded panel in the list, rendered by the page itself.
 * The cook-log form expands inline under the tapped
 * own-section card, so a bare `onLogCookPress(id)` callback */

/* * with rows rendered end to end here would leave it nowhere
 * to render. The host instead names the open row and the
 * form's intents as data (`cookLogForm`), and the page
 * renders the DS RatingForm (the generalized cook-log form,
 * #176) as that row's accessory (MediaRow's `accessory`),
 * directly under the row's card. While a row's form is open,
 * that row's log-cook control is hidden — the
 * control-hides-while-the-form-is-open behavior the app card
 * had. The form's rating/notes state stays inside the form */

/* * and its mutation stays in the app; other rows' controls
 * and the `onLogCookPress` firing semantics are unchanged.
 * Discovery rows are public content: they carry no accessory
 * and no log-cook control.
 *
 * Row actions: an own row's only action is logging a cook, and
 * the control is the recipe's rating. A rated recipe renders
 * its stars (see `RecipesPageItem.rating`) and pressing them
 * fires `onLogCookPress`; an unrated recipe renders a single */

/* * icon-only button — one unfilled star, no text — firing the
 * same callback. Both states are the page-local RatingStars
 * composition's pressable form (bottom of this file). There is
 * deliberately no Delete in the list: deleting a recipe lives
 * on RecipeDetailPage (its `onDeletePress` chip).
 *
 * Placement is structural, not cosmetic (Stephen's direction,
 * 2026-10-24, after inspecting PR #120's final narrow
 * baseline): the control renders INLINE inside the text block — */

/* * in the subtitle's wrapping flow, immediately after the
 * subtitle text — and is never a flex item of the card row. As
 * a trailing row item it still competed with the text block for
 * the row's width and the narrow capture showed the same #205
 * failure (title wrapping a character at a time while the stars
 * held their width at the row's right edge). Inside the text
 * block the control can only wrap within the block's own full
 * width, below the subtitle it follows; the row keeps exactly
 * two flex children — thumbnail and text block. The page-local */

/* * MediaRow composition owns that geometry (see its
 * `subtitleAction` slot).
 *
 * (The #96 collapsed filter bar that used to render here was
 * removed in the #973 rework — see the filtering note above;
 * its filter props left the page contract with it.)
 *
 * Pagination (#559): each section paginates independently
 * through its OWN instance of the shared catalog pagination */

/* * pattern (useCatalogPagination, #285) — `onLoadMore` is the
 * DISCOVERY section's continuation and `onOwnLoadMore` is the
 * OWN section's. The list's end-reached signal (and the web
 * scroll sentinel) calls BOTH instances' handlers, and each
 * instance latches, guards, and re-arms on its own section's
 * state alone: the discovery instance gates on the discovery
 * first load and discovery error states only, the own
 * instance on the own first load and own error states only.
 * A discovery failure therefore never stalls own pagination, */

/* * and an own failure never stalls discovery pagination.
 *
 * #119: the page composes design-system components and passes
 * data and callbacks only. The layout it used to hand-style
 * lives in the components it renders: BoundedList (the bounded
 * list, its content inset, the 12px row separation),
 * the skeleton loading rows (the loading states, #278),
 * SectionHeading (the section titles), DiscoveryCard (the
 * discovery rows). The own row and its rating control are the */

/* * shared RecipeRow composition (recipeRow.tsx, #657), built
 * from the shared Card / Thumbnail / Text / LinkOverlay
 * components: a tranche page adds no library components
 * (Stephen's rule, 2026-10-29), so the row lives in an
 * internal page module, never the library.
 */

/** One own-section recipe row's view-model: the shared
 * recipe-row item (see recipeRow.tsx, #657) — aliased here so
 * the two pages' rows cannot drift. */
export type RecipesPageItem = RecipeRowItem;

/** The browse modes the own section's switcher offers
 * (#1140): the switcher view's value set, re-exported here so
 * hosts type the page's browse-mode props from the page. */
export type {RecipeBrowseModeLabels, RecipeBrowseModeValue} from '@spudly/ui/views/eciperay/RecipeBrowseSwitcherView';

/** One grouped own section (#1140): a host-computed group of
 * own recipes under its host-supplied heading (a category, a
 * first letter, …). The host groups and orders; the page only
 * renders the groups in the order supplied. */
export type RecipesPageOwnSection = {
  title: string;
  items: RecipesPageItem[];
};

/**
 * The ingredient-mode picker slot's contract (#1140):
 * AutocompletePicker-shaped (options in, selected value +
 * onChange out), mirroring the picker's own result/selection
 * view-models. The host runs its ingredient search itself and
 * feeds `options` back in; the selection crosses out through
 * `onSelectItem` / `onRemoveSelectedItem`, and the host applies
 * it through its existing `ingredient` list filter. The page
 * renders the DS AutocompletePicker from this data when the */

/* * browse mode is the ingredient mode — no fetching or filter
 * logic lives in the DS.
 */
export type RecipesPageIngredientPicker = {
  /** The picker's search text, controlled by the host. */
  searchText: string;
  onSearchTextChange: (text: string) => void;
  /** Options for the current search text, in the host's order. */
  options: AutocompletePickerResult[];
  /** An ingredient search is in flight. */
  isSearching?: boolean;
  /** The selected ingredient, or null when none is applied. */
  selectedItem: AutocompletePickerSelectedItem | null;
  /** Called with the id of the option the user picked. */
  onSelectItem: (id: string) => void;
  /** Called when the selected ingredient's Remove action is pressed. */
  onRemoveSelectedItem: (id: string) => void;
  placeholder?: string;
  searchAccessibilityLabel?: string;
  noResultsMessage?: string;
  searchError?: string | null;
};

/** One discovery-section recipe row's view-model (the public
 * catalog's shape — formerly DiscoverPage's item, owned here
 * since DiscoverPage's removal in #784). The app formats
 * `subtitle` (its discovery meta line — "By {author} · {rating}
 * · {satiety}", with the author fallback applied app-side) and
 * builds `href` (the recipe's permalink); the view only renders
 * them. Nothing else is in the model: the card renders no
 * description, servings/times, tags, or nutrition, and the slug
 * is needed only to build the permalink, which stays app-side
 * inside `href`. */
export type RecipesPageDiscoveryItem = {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string | null;
  /** The recipe's permalink (`/recipe/{id}/{slug}`), built by
   * the host. The card renders as a real anchor to this URL on
   * web — see the header's navigation note. */
  href: string;
  /** Per-card toggle actions (#791, #1205): the host's
   * per-recipe toggle entries (e.g. its save / hide / show-less
   * actions) as plain data — labels, icon names, toggle states,
   * and callbacks are the host's; the tile renders them as its
   * DS-owned overlay toggle buttons. Absent or empty renders no
   * buttons. The `subtitle` field above is host data the tile no
   * longer renders (#1205: the tile's only text is its title). */
  actions?: DiscoveryCardAction[];
};

/** The cook-log form's submit view-model (#687). */
export type RecipesPageCookLogFormValues = {
  rating: 1 | 2 | 3 | 4 | 5 | null;
  notes: string | null;
};

/** The open row's cook-log form (#687): the row it belongs to
 * plus the form's intents, as data. */
export type RecipesPageCookLogForm = {
  /** The own-section row the form is expanded under. */
  recipeId: string;
  onSubmit: (values: RecipesPageCookLogFormValues) => void;
  onSkip: () => void;
  isPending: boolean;
  /** Defaults to the voice object's ratingForm title (#539). */
  title?: string;
  /** Defaults to the voice object's ratingForm notesPlaceholder (#539). */
  notesPlaceholder?: string;
  /** Defaults to the voice object's ratingForm secondaryLabel (#539). */
  secondaryLabel?: string;
};

/** The page's single search state (#973): driven solely by the
 * header search (AppTopBar) — the page renders no search field
 * and no filter UI of its own (filtering is expressed through
 * the search query's syntax qualifiers, #611). The pair stays
 * on the page contract because the host's one search state
 * lives here. */
export type RecipesPageSearchProps = {
  /** The host's single search string for the catalog,
   * driven by the header search (see the type comment
   * above): the catalog is filtered through this query,
   * including its syntax qualifiers. */
  search: string;
  /** Called with the new string each time the header search
   * changes; the host stores it and passes it back as
   * `search`. */
  onSearchChange: (value: string) => void;
};

export type RecipesPageProps = RecipesPageSearchProps & {
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
  /**
   * Photography-led lead image (#852): a host-supplied image URL
   * rendered as the hero `Thumbnail` above the catalog, following
   * RecipeDetailPage's pattern. It rides in the list header so it
   * scrolls with the catalog on native and renders above the
   * catalog on web, in both variants. Absent or null, nothing
   * renders in the lead slot and the page stays text-led as
   * before — no placeholder art is baked into the design system
   * (Stephen's approved option 1 for #852).
   */
  leadImageUrl?: string | null;
  /** Accessible name for the lead image; absent, it is decorative. */
  leadImageAccessibilityLabel?: string;

  /**
   * Which catalog this page renders (#547, Option 2 — RecipesPage
   * and DiscoverPage merged into ONE page component):
   * "signed-in" (default) is the unified own + discovery browse;
   * "public" is the signed-out public catalog (the former
   * DiscoverPage contract, whose props follow below). Public vs
   * signed-in behavior is driven entirely by this prop and the
   * props each mode supplies.
   */
  variant?: "signed-in" | "public";
  /**
   * The page title copy, rendered as the page's heading
   * (CatalogHeader — the DS page heading, a level-1 heading)
   * above the catalog in BOTH variants (#984): public mode's
   * title (the former DiscoverPage `title`) and, since #984,
   * the signed-in variant's page title, so a signed-in host
   * passes its "Recipes" heading here instead of styling its
   * own `<h1>` from DS tokens. Optional in signed-in mode:
   * absent, no page heading renders and the own section's */

  /* * heading opens the page, exactly as before #984.
   */
  title?: string;
  /** Public mode: empty-state message. */
  emptyMessage?: string;
  /** Public mode: the failed first load's message; null/absent renders no error state. */
  errorMessage?: string | null;
  /** Public mode: the public recipes to render. */
  recipes?: RecipesPageDiscoveryItem[];
  /** Public mode: first-load in flight. */
  loading?: boolean;

  /** The own section's title — caller-supplied copy (e.g. "Your
   * recipes"), rendered as the section's heading above its
   * rows. The section always renders, even when it holds no
   * recipes: it collapses to its empty state, never disappears
   * (#415). */
  ownTitle?: string;
  /** The user's own recipes (created + shared-with-me, shared
   * items carrying `badgeLabel`), already filtered/sorted by
   * the app under the page's one search/filter state. */
  ownRecipes?: RecipesPageItem[];
  /** Own section's first load in flight: the section renders
   * skeleton rows (#278); the discovery section is unaffected. */
  loadingOwn?: boolean;
  /** The own section's failed-load message, composed by the
   * app; null/absent renders no error state. A failure here
   * never hides the discovery section. */
  ownErrorMessage?: string | null;
  /** Own section's empty-state title, shown when the section
   * is empty and not loading and has no error. Defaults to the
   * Recipes screen's "No recipes found.". */
  ownEmptyTitle?: string;
  /** Own section's empty-state body shown under
   * `ownEmptyTitle`. The Recipes screen has none; a host can
   * pass the shared-with-me screen's second sentence here
   * (#185's copy survives as caller data). */
  ownEmptyBody?: string;
  /**
   * Grouped own sections (#1140, for eciperay #794 tranche 3):
   * when supplied, the own area renders one section heading
   * per group with its rows, in the caller's order, INSTEAD of
   * the flat `ownRecipes` list under `ownTitle` (the `ownTitle`
   * heading still opens the own area). Grouping is the host's
   * computation — the page renders the groups as given. The
   * own section's loading / error states stay section-wide
   * (they replace every group, as they replace the flat list); */

  /* * a group with no items renders the own empty state under
   * its heading, and when every group is empty the own area
   * collapses to the single own empty state, exactly as the
   * flat list does. Own pagination counts the groups' items.
   */
  ownSections?: RecipesPageOwnSection[];
  /**
   * The own section's browse mode (#1140): when supplied (with
   * `onBrowseModeChange`), the page renders the DS-owned
   * browse-mode switcher (RecipeBrowseSwitcherView) above the
   * own section. Mode state, persistence, and grouping stay
   * host-side — the page only renders the active mode and
   * reports selections. Absent, no switcher renders.
   */
  browseMode?: RecipeBrowseModeValue;
  /** Reports the browse mode the user selected in the switcher. */
  onBrowseModeChange?: (mode: RecipeBrowseModeValue) => void;
  /**
   * The switcher's mode labels as copy props (#1140): any mode
   * the host omits falls back to the English defaults
   * ("All" / "Categories" / "A–Z" / "By ingredient").
   */
  browseModeLabels?: Partial<RecipeBrowseModeLabels>;
  /** The switcher's accessible name. Defaults to "Browse mode". */
  browseModeLabel?: string;
  /**
   * The ingredient-mode picker slot (#1140): rendered by the
   * page (the DS AutocompletePicker) under the switcher only
   * while `browseMode` is "ingredient". See
   * RecipesPageIngredientPicker for the contract.
   */
  ingredientPicker?: RecipesPageIngredientPicker;

  /** The discovery section's title — caller-supplied copy
   * (e.g. "Discover"), rendered as the section's heading above
   * its rows. Optional: the heading renders only when a title
   * is supplied. The whole discovery section is omitted when
   * `discoveryRecipes` is not supplied (#512). */
  discoveryTitle?: string;
  /** Public discovery recipes, already filtered/sorted by the
   * app under the same one search/filter state as the own
   * section. Optional (#512): when omitted, the discovery
   * section does not render at all — no heading, spinner,
   * error, or empty row — and discovery pagination stays
   * inert. */
  discoveryRecipes?: RecipesPageDiscoveryItem[];
  /** Discovery section's first load in flight: the section
   * renders skeleton rows (#278); the own section is unaffected.
   * Defaults to false when the section is supplied. */
  loadingDiscovery?: boolean;
  /** The discovery section's failed-load message, composed by
   * the app; null/absent renders no error state. A failure
   * here never hides the own section. */
  discoveryErrorMessage?: string | null;
  /** Discovery section's empty-state title, shown when the
   * section is empty and not loading and has no error.
   * Defaults to the public catalog's "No public recipes match
   * your search.". */
  discoveryEmptyTitle?: string;
  /** Discovery section's empty-state body shown under
   * `discoveryEmptyTitle`. */
  discoveryEmptyBody?: string;

  /** Discovery next page in flight: skeleton rows render as
   * the list footer, and it is the shared pagination pattern's only
   * fetch signal (see useCatalogPagination, #285): while it is
   * set the end-reached handler swallows duplicate requests,
   * and when a fetch completes having added no new visible rows
   * the pattern re-fires `onLoadMore` so consecutive no-new-rows
   * pages cannot stall pagination. A host whose pages can
   * return no new visible rows (e.g. after client-side
   * filtering) should pass it — without it the list keeps plain */

  /* * fire-once-per-content-length end-reached semantics and an
   * empty page cannot re-arm the signal on its own. */
  isFetchingNextPage?: boolean;
  /**
   * Own-section next page in flight (#438 Part 3): a loading
   * row renders after the own rows. The own section paginates
   * separately from discovery (its continuation is the host's
   * own query, not the shared catalog pattern), so it carries
   * its own fetch signal; hosts whose own section does not
   * paginate omit it. The host app screens used to compose
   * this row themselves from Alert / Spinner (the audit's
   * coverage rows for the browse screens).
   */
  isFetchingNextOwnPage?: boolean;
  /**
   * Own-section next-page failure (#438 Part 3): an error row
   * with a retry action renders after the own rows, in place
   * of the loading row. The first-page failure stays
   * `ownErrorMessage`; this is only the load-more failure.
   */
  ownLoadMoreErrorMessage?: string | null;
  /** The load-more error row's retry intent; the row renders only with the message. */
  onOwnLoadMoreRetry?: () => void;
  /** The retry action's label ("Try again"). */
  ownLoadMoreRetryLabel?: string;
  /**
   * Own-section pagination continuation (#559): the own
   * section's next-page request, fired by the list's
   * end-reached signal through the own section's own instance
   * of the shared catalog pagination pattern (see
   * useCatalogPagination, #285) — gated on the own section's
   * first load and own error states only, never on the
   * discovery section's state, so own pagination keeps firing
   * while discovery is loading or in an error state. Hosts */

  /* * whose own section does not paginate omit it, and the own
   * instance stays inert.
   */
  onOwnLoadMore?: () => void;
  /** Optional own-row action, mirroring the app card's log-cook
   * affordance. "Log cook" is a callback only — pressing it
   * opens the row's cook-log form, which the page renders from
   * the `cookLogForm` data prop (see below); the view owns the
   * control: the recipe's stars when it has a rating, a single
   * icon-only button when it does not. There is no delete
   * callback — deleting a recipe is a RecipeDetailPage action,
   * not a list action. Own-section rows only: discovery rows
   * are links. */
  onLogCookPress?: (recipeId: string) => void;
  /** The open row's cook-log form as data (#687): names the
   * own-section row whose form is expanded; the page renders
   * the DS RatingForm under that row's card, inside the list
   * item, and hides that row's log-cook control while it is
   * open. Omit it (or pass null) when no form is open. Only
   * the submit view-model, the skip intent, and the pending
   * flag cross the boundary — the mutation stays app-side. */
  cookLogForm?: RecipesPageCookLogForm | null;
  /** The discovery section's pagination hook, wired to the
   * list's end-reached signal through the shared catalog
   * pagination pattern (useCatalogPagination, #285 — the same
   * pattern DiscoverPage uses, so the catalogs share one
   * pagination contract). */
  onLoadMore?: () => void;
  /**
   * Discovery-section next-page failure (#559): an error row
   * with a retry action renders after the discovery rows, in
   * place of the discovery loading-more footer — the discovery
   * counterpart of `ownLoadMoreErrorMessage`. The first-page
   * failure stays `discoveryErrorMessage`; this is only the
   * load-more failure. While it is set, the discovery
   * pagination instance's gate is closed, so the end-reached
   * signal cannot re-fire the failed continuation silently — */

  /* * the retry action is the way forward.
   */
  discoveryLoadMoreErrorMessage?: string | null;
  /** The discovery load-more error row's retry intent; the row renders only with the message. */
  onDiscoveryLoadMoreRetry?: () => void;
  /** The discovery retry action's label ("Try again"). */
  discoveryLoadMoreRetryLabel?: string;
};

/**
 * The unified list's row model: the one list renders both
 * sections as a single row sequence — each section's heading,
 * then either its state row (loading / error / empty) or its
 * recipe rows. Building the sequence explicitly is what keeps
 * the sections independent: a section's state replaces only
 * its own rows, never the other section's.
 */
type RecipesPageRow =
  | { kind: "browseSwitcher" }
  | { kind: "ingredientPicker" }
  | { kind: "ownHeading" }
  | { kind: "ownSectionHeading"; title: string; sectionIndex: number }
  | { kind: "ownRecipe"; item: RecipesPageItem; groupKey: string }
  | { kind: "loadingOwn" }
  | { kind: "ownError"; message: string }
  | { kind: "ownEmpty" }
  | { kind: "loadingOwnMore" }
  | { kind: "ownLoadMoreError"; message: string }
  | { kind: "discoveryHeading"; title: string }
  | { kind: "discoveryRecipe"; item: RecipesPageDiscoveryItem }
  | { kind: "discoveryMasonry"; items: RecipesPageDiscoveryItem[] }
  | { kind: "discoveryLoadMoreError"; message: string }
  | { kind: "loadingDiscovery" }
  | { kind: "discoveryError"; message: string }
  | { kind: "discoveryEmpty" };

const recipesPageStaticRowKeys = {
  browseSwitcher: "browse-switcher",
  ingredientPicker: "ingredient-picker",
  ownHeading: "own-heading",
  loadingOwn: "own-loading",
  ownError: "own-error",
  ownEmpty: "own-empty",
  loadingOwnMore: "own-loading-more",
  ownLoadMoreError: "own-load-more-error",
  discoveryHeading: "discovery-heading",
  discoveryMasonry: "discovery-masonry",
  discoveryLoadMoreError: "discovery-load-more-error",
  loadingDiscovery: "discovery-loading",
  discoveryError: "discovery-error",
  discoveryEmpty: "discovery-empty",
} as const;

function recipesPageRowKey(row: RecipesPageRow): string {
  if (row.kind === "ownRecipe") return `own-recipe-${row.groupKey}-${row.item.id}`;
  if (row.kind === "ownSectionHeading") return `own-section-heading-${row.sectionIndex}`;
  if (row.kind === "discoveryRecipe") return `discovery-recipe-${row.item.id}`;
  return recipesPageStaticRowKeys[row.kind];
}

/**
 * Web scroll sentinel (#547): on web the catalogs render in
 * whole-page document flow with NO windowing, so pagination is
 * driven by this trailing sentinel instead of a FlatList's
 * end-reached signal. An IntersectionObserver on the sentinel
 * element fires the pagination handlers as the reader approaches
 * the bottom; where the sentinel's DOM node cannot be resolved
 * (non-DOM refs), a window scroll listener performs the same
 * near-bottom check as a fallback. Native never renders this — */

/* * native keeps its FlatList and its end-reached signal.
 *
 * Per-section availability and deduplication (#559): the
 * sentinel takes one section per paginating catalog section —
 * each section's own pagination handler (`onVisible`, undefined
 * while that section is gated) and its own fetching flag. All
 * tracking is PER SECTION: each section carries its own dedup
 * latch, availability is tracked per section, and fetching is
 * tracked per section. A single combined handler/flag would */

/* * stall pagination: if the sentinel became visible while BOTH
 * sections were gated, a combined fire would consume the shared
 * latch (both hooks swallow it), and when one section's gate
 * later opened, neither the combined availability nor the
 * combined fetching flag would change, so no recheck would
 * fire for that section. With per-section wiring, a section
 * that becomes available is rechecked on its own transition,
 * and a fetching change clears only that section's latch.
 * */

/* * Recheck (PR #556 review): the observer only calls back when
 * the sentinel's intersection CHANGES, so two stalls are
 * possible — the first callback arrives while pagination is
 * gated (no handler), or a fetch adds rows yet leaves the
 * sentinel inside the 400px margin. The sentinel therefore
 * tracks its own visibility and rechecks it whenever a section
 * becomes available (that section's handler goes from absent
 * to present) and whenever that section's fetch completes
 * (its `isFetchingNextPage` falls): if it is still within the */

/* * margin, it fires that section's handler again. The recheck
 * coordinates with the hook's no-new-rows re-arm through the
 * hook itself (useCatalogPagination's completion claim): a
 * recheck fire on the completion commit claims that
 * completion, the re-arm stands down, and the continuation is
 * requested exactly once.
 *
 * Deduplication (PR #556 review, round 2): every notification
 * path — the observer, the no-observer fallback's near-bottom */

/* * check, and the recheck — goes through each section's latched
 * fire: a visibility episode may request a section's
 * continuation only once, until the sentinel leaves the margin
 * or that section's fetch state changes. Without the latch the
 * fallback's mount-time check and the recheck effect's mount
 * run both fired before the host could commit
 * `isFetchingNextPage`, requesting the same continuation
 * twice — and a host that omits the fetching flag had no guard
 * against it at all. The latch never assumes that flag: a host */

/* * that omits it simply gets one request per visibility episode
 * per section.
 *
 * Mount-time visibility (#570): visibility before any real
 * scroll — the observer's first verdict on a short first page,
 * or the fallback's near-bottom computation from zero page
 * metrics in jsdom — is NOT a request: the sentinel fires only
 * once a window scroll has been observed. That scroll also
 * routes into each section's hook through `onScrollSignal`, */

/* * arming the hook's own initial-fire guard, so mount-time and
 * post-scroll visibility are distinguished at both layers and
 * the first page renders without an unprompted fetch.
 */
type WebScrollSentinelSection = {
  onVisible?: (() => void) | undefined;
  isFetchingNextPage?: boolean;
  /** Report a real window scroll to the section's pagination
   * hook, arming its initial-fire guard (#570). */
  onScrollSignal?: (() => void) | undefined;
};

const WebScrollSentinel: FC<{sections: WebScrollSentinelSection[]}> = ({sections}) => {
  const ref = useRef<{ nodeType?: number } | null>(null);
  const sectionsRef = useRef(sections);
  // Whether the sentinel is currently within the 400px margin
  // (the observer's last verdict, or the fallback's near-bottom
  // computation): the recheck below consults it, because no new
  // observer callback arrives while it simply stays true.
  const visibleRef = useRef(false);
  // Whether a real scroll has been observed (#570): visibility
  // at mount — before any scroll, with zero/unknown page
  // metrics — must not fire a section's continuation; only
  // post-scroll visibility may. A window scroll marks this,
  // routes the scroll signal into each section's hook guard,
  // and re-fires a sentinel that is already visible.
  const hasScrolledRef = useRef(false);
  // Whether this visibility episode has already requested each
  // section's continuation: one dedup latch per section (see
  // the header). Cleared for all sections when the sentinel
  // leaves the margin, and for a single section when that
  // section's fetch state changes, so each new episode — and
  // each completed fetch — may request once more.
  const requestedRefs = useRef<boolean[]>([]);
  // One section's latched fire: a no-op while that section has
  // no handler mounted (pagination gated — that absence must
  // NOT latch, or the recheck on that section becoming
  // available could not fire) and a no-op once this episode
  // has already requested that section's continuation.
  const fireSection = (index: number) => {
    const handler = sectionsRef.current[index]?.onVisible;
    if (!handler || requestedRefs.current[index]) return;
    requestedRefs.current[index] = true;
    handler();
  };
  const fireAllSections = () => {
    for (const [index, _] of sectionsRef.current.entries()) {
      fireSection(index);
    }
  };
  const clearAllLatches = () => {
    requestedRefs.current = sectionsRef.current.map(() => false);
  };
  const markScrolled = () => {
    hasScrolledRef.current = true;
    for (const section of sectionsRef.current) {
      section.onScrollSignal?.();
    }
  };
  useEffect(() => {
    sectionsRef.current = sections;
  });
  const onWindowScroll = () => {
    markScrolled();
    if (visibleRef.current) {
      fireAllSections();
    }
  };
  const checkSentinelVisibility = () => {
    const doc = document.documentElement;
    const nearBottom = doc.scrollHeight - window.innerHeight - window.scrollY <= 400;
    visibleRef.current = nearBottom;
    if (window.scrollY > 0) {
      markScrolled();
    }
    if (nearBottom) {
      if (hasScrolledRef.current) {
        fireAllSections();
      }
    } else {
      clearAllLatches();
    }
  };
  const setupObserverSentinel = (node: Element) => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        visibleRef.current = visible;
        if (visible) {
          if (hasScrolledRef.current) {
            fireAllSections();
          }
        } else {
          clearAllLatches();
        }
      },
      { rootMargin: "400px" },
    );
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    observer.observe(node);
    return () => {
      window.removeEventListener("scroll", onWindowScroll);
      observer.disconnect();
    };
  };
  const setupFallbackSentinel = () => {
    checkSentinelVisibility();
    window.addEventListener("scroll", checkSentinelVisibility, { passive: true });
    window.addEventListener("resize", checkSentinelVisibility);
    return () => {
      window.removeEventListener("scroll", checkSentinelVisibility);
      window.removeEventListener("resize", checkSentinelVisibility);
    };
  };
  useEffect(() => {
    /* v8 ignore next -- platform arm: the sentinel is only rendered from the page's web branches, so the non-web arm cannot execute in the client Jest environment (native keeps the FlatList signal) */
    if (!isWeb || typeof window === "undefined") return;
    const node = ref.current as unknown as Element | null;
    if (node && typeof IntersectionObserver !== "undefined" && "nodeType" in node) {
      return setupObserverSentinel(node);
    }
    /* v8 ignore next -- platform arm: a windowless document cannot occur in the client Jest environment or a web browser */
    if (typeof document === "undefined") return;
    return setupFallbackSentinel();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-once listener registration: fireAllSections/fireSection read only refs (sectionsRef/requestedRefs), so there is no reactive value to depend on.
  }, []);
  // The recheck, per section: a section becoming available, or
  // that section's fetch state changing, can each leave a
  // visible sentinel with no pending observer callback — fire
  // that section's latched handler once per such TRANSITION.
  // The previous per-section values are tracked so the
  // effect's mount run is not itself a transition: at mount
  // the fallback check above has already fired for this
  // episode, and a second mount fire is exactly the duplicate
  // round 2 flagged.

  // A section's fetch-state change clears
  // ONLY that section's latch first, so a completed fetch may
  // request its continuation even while the sentinel never
  // left the margin; an availability transition rechecks ONLY
  // the section that became available. Declared after the
  // sections-ref effect above, so it always calls the latest
  // handlers.
  const prevFetchingRefs = useRef<boolean[]>(
    sections.map((section) => Boolean(section.isFetchingNextPage)),
  );
  const prevAvailableRefs = useRef<boolean[]>(
    sections.map((section) => section.onVisible !== undefined),
  );
  useEffect(() => {
    for (const [index, section] of sections.entries()) {
      const fetching = Boolean(section.isFetchingNextPage);
      const available = section.onVisible !== undefined;
      const fetchingChanged = prevFetchingRefs.current[index] !== fetching;
      const availableChanged = prevAvailableRefs.current[index] !== available;
      prevFetchingRefs.current[index] = fetching;
      prevAvailableRefs.current[index] = available;
      if (fetchingChanged) {
        requestedRefs.current[index] = false;
      }
      if ((fetchingChanged || availableChanged) && visibleRef.current && hasScrolledRef.current) {
        fireSection(index);
      }
    }
  });
  /* v8 ignore next -- platform arm: the sentinel is only rendered from the page's web branches, so the non-web arm cannot execute here */
  if (!isWeb) return null;
  return <ScrollSentinel sentinelRef={ref} />;
}

/**
 * Full-page unified Recipes browse view (#415): the own
 * section (created + shared-with-me, preferred
 * placement), and the discovery section in the fixed `list`
 * shell, on one scroll surface. Controlled — see the file
 * header for the contract and the layout regressions its
 * structure guards.
 */
export const RecipesPage: FC<RecipesPageProps> = (props) => {
  const {
    leadImageUrl,
    leadImageAccessibilityLabel,
    variant = "signed-in",
    title,
    emptyMessage: publicEmptyMessage = "",
    errorMessage: publicErrorMessage = null,
    recipes: publicRecipes,
    loading: publicLoading = false,
    ownTitle = "",
    ownRecipes = [],
    loadingOwn = false,
    ownErrorMessage = null,
    ownEmptyTitle = "No recipes found.",
    ownEmptyBody,
    ownSections,
    browseMode,
    onBrowseModeChange,
    browseModeLabels,
    browseModeLabel = "Browse mode",
    ingredientPicker,
    discoveryTitle,
    discoveryRecipes,
    loadingDiscovery = false,
    discoveryErrorMessage = null,
    discoveryEmptyTitle = "No public recipes match your search.",
    discoveryEmptyBody,
    isFetchingNextPage = false,
    isFetchingNextOwnPage = false,
    ownLoadMoreErrorMessage = null,
    onOwnLoadMoreRetry,
    ownLoadMoreRetryLabel = "Try again",
    onOwnLoadMore,
    onLogCookPress,
    onLoadMore,
    discoveryLoadMoreErrorMessage = null,
    onDiscoveryLoadMoreRetry,
    discoveryLoadMoreRetryLabel = "Try again",
    cookLogForm,
  } = props;

  // Pagination: the shared catalog pattern (#285) — the same
  // hook DiscoverPage uses — run as TWO independent instances
  // (#559), one per section. The discovery instance's
  // continuation is the discovery section's, so its item count
  // is the discovery count and its mount gate covers the
  // discovery first load plus the discovery error states (the
  // first-page error and the load-more error): while any of
  // those shows, the list's end must not start a discovery
  // page request.

  // The gate deliberately does NOT read the own
  // section's state — the sections page independently.
  // The discovery section is present only when the host
  // supplies its recipes (#512); when absent, pagination is
  // inert — item count 0 and canPaginate false — so the
  // end-reached handler can never fire a discovery request.
  const hasDiscovery = discoveryRecipes !== undefined;
  const {
    onEndReached,
    onScroll,
    onEndReachedThreshold,
    onLayout: discoveryLayout,
    onContentSizeChange: discoveryContentSizeChange,
    onScrollSignal: discoveryScrollSignal,
  } = useCatalogPagination({
    onLoadMore,
    isFetchingNextPage,
    itemCount: discoveryRecipes === undefined ? 0 : discoveryRecipes.length,
    canPaginate:
      hasDiscovery && !loadingDiscovery && !discoveryErrorMessage && !discoveryLoadMoreErrorMessage,
  });

  // The own section's item count (#1140): the flat list's
  // length, or the grouped sections' total when the host
  // supplies `ownSections` — pagination gates on what the own
  // area actually renders.
  const ownItemCount =
    ownSections === undefined
      ? ownRecipes.length
      : ownSections.reduce((total, section) => total + section.items.length, 0);

  // The switcher's labels (#1140): host copy per mode, with
  // the English defaults filling any mode the host omits.
  const resolvedBrowseModeLabels: RecipeBrowseModeLabels = {
    all: browseModeLabels?.all ?? "All",
    categories: browseModeLabels?.categories ?? "Categories",
    az: browseModeLabels?.az ?? "A–Z",
    ingredient: browseModeLabels?.ingredient ?? "By ingredient",
  };

  // The own section's pagination instance (#559): its own
  // continuation (`onOwnLoadMore`), its own fetch signal
  // (`isFetchingNextOwnPage`), and its own count and gate —
  // the own first load plus the own error states only. It
  // never reads the discovery section's state, so own
  // pagination keeps firing while discovery is loading or in
  // an error state (and vice versa).
  const ownPagination = useCatalogPagination({
    onLoadMore: onOwnLoadMore,
    isFetchingNextPage: isFetchingNextOwnPage,
    itemCount: ownItemCount,
    canPaginate: !loadingOwn && !ownErrorMessage && !ownLoadMoreErrorMessage,
  });

  // The list's end-reached and scroll signals fan out to BOTH
  // instances: each instance's handler applies its own gate,
  // fetch guard, and end latch, so a signal one section must
  // swallow never suppresses the other section's continuation.
  // Both instances share the default end-reached threshold, so
  // the discovery instance's threshold serves the list.
  const handleListEndReached = () => {
    onEndReached?.();
    ownPagination.onEndReached?.();
  };
  const handleListScroll = (event: Parameters<typeof onScroll>[0]) => {
    onScroll(event);
    ownPagination.onScroll(event);
  };
  // The list's layout signals fan out to both instances too
  // (#570): each instance's initial-fire guard reads its own
  // visible and content lengths from them.
  const handleListLayout = (event: LayoutChangeEvent) => {
    discoveryLayout(event);
    ownPagination.onLayout(event);
  };
  const handleListContentSizeChange = (width: number, height: number) => {
    discoveryContentSizeChange(width, height);
    ownPagination.onContentSizeChange(width, height);
  };

  // Public-mode pagination (#547): the same shared pattern,
  // gated on the public catalog's own first load and error
  // state. Inert in signed-in mode (canPaginate false there is
  // not used — the signed-in branch above owns that mode).
  const publicPagination = useCatalogPagination({
    onLoadMore,
    isFetchingNextPage,
    itemCount: publicRecipes === undefined ? 0 : publicRecipes.length,
    canPaginate: variant === "public" && !publicLoading && !publicErrorMessage,
  });

  // The unified row sequence: own section first (preferred
  // placement), then discovery. Each section contributes its
  // heading plus exactly one of — its loading row, its error
  // row, its empty row, or its recipe rows — so the sections'
  // states are independent by construction.
  const rows: RecipesPageRow[] = [];
  // The browse-mode switcher and the ingredient picker slot
  // (#1140) sit above the own section: the switcher whenever
  // the host drives a browse mode, the picker only while the
  // ingredient mode is active and the host supplies the slot's
  // contract.
  if (browseMode !== undefined) {
    rows.push({ kind: "browseSwitcher" });
  }
  if (browseMode === "ingredient" && ingredientPicker !== undefined) {
    rows.push({ kind: "ingredientPicker" });
  }
  rows.push({ kind: "ownHeading" });
  if (loadingOwn) {
    rows.push({ kind: "loadingOwn" });
  } else if (ownErrorMessage) {
    rows.push({ kind: "ownError", message: ownErrorMessage });
  } else if (ownSections !== undefined) {
    // Grouped own sections (#1140): one heading per group with
    // its rows, in the caller's order, instead of the flat
    // list. A group with no items renders the own empty state
    // under its heading; when every group is empty the own
    // area collapses to the single own empty state, as the
    // flat list does.
    if (ownItemCount === 0) {
      rows.push({ kind: "ownEmpty" });
    } else {
      for (const [sectionIndex, section] of ownSections.entries()) {
        rows.push({ kind: "ownSectionHeading", title: section.title, sectionIndex });
        if (section.items.length === 0) {
          rows.push({ kind: "ownEmpty" });
        } else {
          for (const item of section.items) {
            rows.push({ kind: "ownRecipe", item, groupKey: `section-${sectionIndex}` });
          }
        }
      }
      if (ownLoadMoreErrorMessage) {
        rows.push({ kind: "ownLoadMoreError", message: ownLoadMoreErrorMessage });
      } else if (isFetchingNextOwnPage) {
        rows.push({ kind: "loadingOwnMore" });
      }
    }
  } else if (ownRecipes.length === 0) {
    rows.push({ kind: "ownEmpty" });
  } else {
    for (const item of ownRecipes) {
      rows.push({ kind: "ownRecipe", item, groupKey: "own" });
    }
    // The own section's load-more state (#438 Part 3): the
    // failure row wins over the loading row, as a section's
    // error replaces its spinner in the sections above.
    if (ownLoadMoreErrorMessage) {
      rows.push({ kind: "ownLoadMoreError", message: ownLoadMoreErrorMessage });
    } else if (isFetchingNextOwnPage) {
      rows.push({ kind: "loadingOwnMore" });
    }
  }
  if (discoveryRecipes !== undefined) {
    if (discoveryTitle) {
      rows.push({ kind: "discoveryHeading", title: discoveryTitle });
    }
    if (loadingDiscovery) {
      rows.push({ kind: "loadingDiscovery" });
    } else if (discoveryErrorMessage) {
      rows.push({ kind: "discoveryError", message: discoveryErrorMessage });
    } else if (discoveryRecipes.length === 0) {
      rows.push({ kind: "discoveryEmpty" });
    } else if (isWeb) {
      // Web discovery masonry (#1148): the whole section is
      // ONE row — a MasonryGrid of every discovery item, in
      // the host's ranked order — so the grid, not the list,
      // owns the section's layout. Native keeps the per-item
      // list rows in the branch below, exactly as before.
      rows.push({ kind: "discoveryMasonry", items: discoveryRecipes });
      if (discoveryLoadMoreErrorMessage) {
        rows.push({ kind: "discoveryLoadMoreError", message: discoveryLoadMoreErrorMessage });
      }
    } else {
      for (const item of discoveryRecipes) {
        rows.push({ kind: "discoveryRecipe", item });
      }
      // The discovery section's load-more state (#559): the
      // failure row renders after the discovery rows and wins
      // over the loading-more footer (the footer spinner below
      // is suppressed while the error is set), exactly as
      // ownLoadMoreError wins over loadingOwnMore above.
      if (discoveryLoadMoreErrorMessage) {
        rows.push({ kind: "discoveryLoadMoreError", message: discoveryLoadMoreErrorMessage });
      }
    }
  }

  const ownRecipeRow = (row: Extract<RecipesPageRow, { kind: "ownRecipe" }>) => {
    const item = row.item;
    const accessory =
      cookLogForm?.recipeId === item.id ? (
        <RatingForm
          variant="light"
          onSubmit={cookLogForm.onSubmit}
          onSkip={cookLogForm.onSkip}
          isPending={cookLogForm.isPending}
          title={cookLogForm.title}
          notesPlaceholder={cookLogForm.notesPlaceholder}
          secondaryLabel={cookLogForm.secondaryLabel}
        />
      ) : null;
    return <RecipeRow item={item} onLogCookPress={onLogCookPress} accessory={accessory} />;
  };

  const ownHeadingRow = () => (
    <Col>
      <SectionHeading>{ownTitle}</SectionHeading>
      <Spacer y="m" />
    </Col>
  );

  const browseSwitcherRow = () => {
    // The row is only built while the host supplies a browse
    // mode (see the row construction above), so the optional
    // prop is present here; a guard would add an unreachable
    // branch the 100% coverage gate cannot cover.
    // eslint-disable-next-line @typescript-eslint/non-nullable-type-assertion-style -- see above: presence is guaranteed by the row construction, and the ! form is banned by no-non-null-assertion
    const mode = browseMode as RecipeBrowseModeValue;
    return (
    <Col>
      <RecipeBrowseSwitcherView
        browseMode={mode}
        onBrowseModeChange={onBrowseModeChange ?? (() => { /* no change callback supplied */ })}
        labels={resolvedBrowseModeLabels}
        label={browseModeLabel}
      />
      <Spacer y="m" />
    </Col>
    );
  };

  const ingredientPickerRow = () => {
    // The row is only built while the host supplies the slot's
    // contract (see the row construction above).
    // eslint-disable-next-line @typescript-eslint/non-nullable-type-assertion-style -- presence is guaranteed by the row construction above; a guard would add an unreachable branch the 100% coverage gate cannot cover, and the ! form is banned by no-non-null-assertion
    const picker = ingredientPicker as RecipesPageIngredientPicker;
    return (
      <Col>
        <AutocompletePicker
          searchText={picker.searchText}
          onSearchTextChange={picker.onSearchTextChange}
          searchResults={picker.options}
          {...(picker.isSearching === undefined ? null : { isSearching: picker.isSearching })}
          onSelectResult={picker.onSelectItem}
          selectedItems={picker.selectedItem ? [picker.selectedItem] : []}
          onRemoveSelectedItem={picker.onRemoveSelectedItem}
          {...(picker.placeholder === undefined ? null : { placeholder: picker.placeholder })}
          {...(picker.searchAccessibilityLabel === undefined
            ? null
            : { searchAccessibilityLabel: picker.searchAccessibilityLabel })}
          {...(picker.noResultsMessage === undefined
            ? null
            : { noResultsMessage: picker.noResultsMessage })}
          {...(picker.searchError === undefined ? null : { searchError: picker.searchError })}
        />
        <Spacer y="m" />
      </Col>
    );
  };

  const ownSectionHeadingRow = (row: Extract<RecipesPageRow, { kind: "ownSectionHeading" }>) => (
    <Col>
      <SectionHeading>{row.title}</SectionHeading>
      <Spacer y="m" />
    </Col>
  );

  const ownEmptyRow = () => (
    <EmptyState title={ownEmptyTitle} {...(ownEmptyBody ? { body: ownEmptyBody } : {})} />
  );

  const ownLoadMoreErrorRow = (row: Extract<RecipesPageRow, { kind: "ownLoadMoreError" }>) => (
    <Alert
      severity="error"
      message={row.message}
      {...(onOwnLoadMoreRetry
        ? {
            actions: [{ label: ownLoadMoreRetryLabel, onPress: onOwnLoadMoreRetry }],
          }
        : {})}
    />
  );

  const renderOwnRow = (row: RecipesPageRow) => {
    if (row.kind === "browseSwitcher") return browseSwitcherRow();
    if (row.kind === "ingredientPicker") return ingredientPickerRow();
    if (row.kind === "ownHeading") return ownHeadingRow();
    if (row.kind === "ownSectionHeading") return ownSectionHeadingRow(row);
    if (row.kind === "ownRecipe") return ownRecipeRow(row);
    if (row.kind === "loadingOwn") return <LoadingOwnRows />;
    if (row.kind === "ownError") return <Alert severity="error">{row.message}</Alert>;
    if (row.kind === "ownEmpty") return ownEmptyRow();
    if (row.kind === "loadingOwnMore") return <LoadingOwnRows />;
    // Every other own-routed kind is handled above; the only
    // remaining one is the own load-more error.
    return ownLoadMoreErrorRow(row as Extract<RecipesPageRow, { kind: "ownLoadMoreError" }>);
  };

  const discoveryHeadingRow = (row: Extract<RecipesPageRow, { kind: "discoveryHeading" }>) => (
    <Col>
      <SectionHeading>{row.title}</SectionHeading>
      <Spacer y="m" />
    </Col>
  );

  const discoveryCard = (item: RecipesPageDiscoveryItem) => (
    <DiscoveryCard
      title={item.title}
      imageUrl={item.imageUrl}
      href={item.href}
      {...(item.actions ? { actions: item.actions } : {})}
    />
  );

  const discoveryRecipeRow = (row: Extract<RecipesPageRow, { kind: "discoveryRecipe" }>) => (
    <Col>
      {discoveryCard(row.item)}
      <Spacer y="m" />
    </Col>
  );

  // Web discovery masonry (#1148): the section's items through
  // MasonryGrid, DiscoveryCard per item, keyed by recipe id.
  // The grid owns the gaps between cards, so no per-card
  // Spacer rides along (the list rows above own theirs).
  const renderDiscoveryCard = (item: RecipesPageDiscoveryItem) => discoveryCard(item);

  const discoveryMasonryRow = (row: Extract<RecipesPageRow, { kind: "discoveryMasonry" }>) => (
    <Col>
      <MasonryGrid
        items={row.items}
        keyExtractor={discoveryCardKeyExtractor}
        renderItem={renderDiscoveryCard}
      />
      <Spacer y="m" />
    </Col>
  );

  // Web discovery loading (#1148): the grid's own skeleton —
  // its dummy items laid out through the same column
  // distribution — so the loading section reads as masonry,
  // not as list-shaped skeleton cards.
  const discoveryMasonryLoading = (items: RecipesPageDiscoveryItem[]) => (
    <MasonryGrid
      items={items}
      loading
      keyExtractor={discoveryCardKeyExtractor}
      renderItem={renderDiscoveryCard}
    />
  );

  const discoveryLoadMoreErrorRow = (
    row: Extract<RecipesPageRow, { kind: "discoveryLoadMoreError" }>,
  ) => (
    <Alert
      severity="error"
      message={row.message}
      {...(onDiscoveryLoadMoreRetry
        ? {
            actions: [
              { label: discoveryLoadMoreRetryLabel, onPress: onDiscoveryLoadMoreRetry },
            ],
          }
        : {})}
    />
  );

  const discoveryEmptyRow = () => (
    <EmptyState
      title={discoveryEmptyTitle}
      {...(discoveryEmptyBody ? { body: discoveryEmptyBody } : {})}
    />
  );

  const renderDiscoveryRow = (row: RecipesPageRow) => {
    if (row.kind === "discoveryHeading") return discoveryHeadingRow(row);
    if (row.kind === "discoveryRecipe") return discoveryRecipeRow(row);
    if (row.kind === "discoveryMasonry") return discoveryMasonryRow(row);
    if (row.kind === "discoveryLoadMoreError") return discoveryLoadMoreErrorRow(row);
    if (row.kind === "loadingDiscovery") {
      // eslint-disable-next-line @typescript-eslint/non-nullable-type-assertion-style -- the loading-discovery row is only built when discoveryRecipes is supplied (row construction above); a guard would add an unreachable branch the 100% coverage gate cannot cover, and the ! form is banned by no-non-null-assertion
      const discoveryItems = discoveryRecipes as RecipesPageDiscoveryItem[];
      return isWeb ? (
        discoveryMasonryLoading(discoveryItems)
      ) : (
        <LoadingDiscoveryRows variant="section" />
      );
    }
    if (row.kind === "discoveryError") return <Alert severity="error">{row.message}</Alert>;
    // Every other discovery-routed kind is handled above; the
    // only remaining one is the discovery empty state.
    return discoveryEmptyRow();
  };

  const renderRow = (row: RecipesPageRow) =>
    row.kind.startsWith("discovery") || row.kind === "loadingDiscovery"
      ? renderDiscoveryRow(row)
      : renderOwnRow(row);


  // The photography-led lead (#852): the hero Thumbnail above
  // the catalog when the host supplies one, nothing when it does
  // not. The header form carries a trailing Spacer for the
  // $3 bottom separation the list rows carry (the rows own
  // their separation individually, so no parent gap can own
  // this one; #746).
  const leadImage = leadImageUrl ? (
    <Thumbnail
      variant="hero"
      src={leadImageUrl}
      {...(leadImageAccessibilityLabel ? { accessibilityLabel: leadImageAccessibilityLabel } : {})}
    />
  ) : null;
  const leadHeader = leadImage ? (
    <Col>
      {leadImage}
      <Spacer y="m" />
    </Col>
  ) : null;

  // The signed-in page title (#984): the host-supplied `title`
  // rendered as the DS page heading (CatalogHeader, the same
  // heading the public variant renders) above the sections,
  // following the lead image when one is supplied. Absent, no
  // page heading renders — the own section's heading opens the
  // page, as before #984. The header form carries the same
  // trailing Spacer as the lead header (the rows own their
  // separation individually; #746).
  const pageHeader = title ? (
    <Col>
      <CatalogHeader title={title} />
      <Spacer y="m" />
    </Col>
  ) : null;

  if (variant === "public") {
    const publicItems: RecipesPageDiscoveryItem[] = publicLoading ? [] : (publicRecipes ?? []);
    let publicWebBody: ReactNode = null;
    if (publicLoading) {
      publicWebBody = discoveryMasonryLoading(publicItems);
    } else if (publicErrorMessage) {
      publicWebBody = <Alert severity="error">{publicErrorMessage}</Alert>;
    } else if (publicItems.length === 0) {
      publicWebBody = <EmptyState title={publicEmptyMessage} />;
    } else {
      publicWebBody = (
        <MasonryGrid
          items={publicItems}
          keyExtractor={(item) => item.id}
          renderItem={(item) => discoveryCard(item)}
        />
      );
    }
    if (isWeb) {
      // Public catalog on web (#547): whole-page flow, no
      // windowing — cards render in document order and the
      // scroll sentinel drives pagination.
      return (
        <BigFooterShell footer={props.footer} scrollMode="content">
          <ScreenContainer variant="list">
            <Col gap="m" px="l">
              {leadImage}
              <CatalogHeader title={title ?? ""} />
              {publicWebBody}
              {isFetchingNextPage ? <LoadingDiscoveryRows /> : null}
              <WebScrollSentinel
                sections={[
                  {
                    onVisible: publicPagination.onEndReached,
                    isFetchingNextPage,
                    onScrollSignal: publicPagination.onScrollSignal,
                  },
                ]}
              />
            </Col>
          </ScreenContainer>
        </BigFooterShell>
      );
    }
    // Public catalog on native: the BoundedList FlatList keeps
    // its windowing as the page's scroll owner — the shell is
    // in "content" mode, so no shell ScrollView wraps it.
    return (
      <BigFooterShell footer={props.footer} scrollMode="content">
        <ScreenContainer variant="list">
          <BoundedList
            separator="md"
            contentInset="page"
            keyboardShouldPersistTaps="handled"
            data={publicItems}
            keyExtractor={(recipe) => recipe.id}
            ListHeaderComponent={
              <>
                {leadHeader}
                <CatalogHeader title={title ?? ""} />
              </>
            }
            renderItem={({ item }) => (
              <DiscoveryCard
                title={item.title}
                imageUrl={item.imageUrl}
                href={item.href}
                {...(item.actions ? { actions: item.actions } : {})}
              />
            )}
            ListEmptyComponent={
              publicLoading ? (
                <LoadingDiscoveryRows />
              ) : publicErrorMessage ? (
                <Alert severity="error">{publicErrorMessage}</Alert>
              ) : (
                <EmptyState title={publicEmptyMessage} />
              )
            }
            ListFooterComponent={isFetchingNextPage ? <LoadingDiscoveryRows /> : undefined}
            onEndReached={publicPagination.onEndReached}
            onScroll={publicPagination.onScroll}
            onEndReachedThreshold={publicPagination.onEndReachedThreshold}
            onLayout={publicPagination.onLayout}
            onContentSizeChange={publicPagination.onContentSizeChange}
          />
        </ScreenContainer>
      </BigFooterShell>
    );
  }

  if (isWeb) {
    // Signed-in catalog on web (#547): whole-page flow, no
    // windowing — every row renders in document order inside
    // the page shell and the scroll sentinel drives BOTH
    // sections' pagination through per-section handlers (each
    // section's own guarded handler — the same handlers the
    // FlatList's end-reached signal fans out to on native, so
    // the shared pagination pattern is unchanged). Each
    // section carries its own fetch signal to the sentinel, so
    // a completed fetch or a gate opening in either section
    // rechecks that section alone (#559).
    return (
      <BigFooterShell footer={props.footer} scrollMode="content">
        <ScreenContainer variant="list">
          <Col px="l">
            {leadHeader}
            {pageHeader}
            {rows.map((row) => (
              <Fragment key={recipesPageRowKey(row)}>{renderRow(row)}</Fragment>
            ))}
            {isFetchingNextPage && !discoveryLoadMoreErrorMessage ? <LoadingOwnRows /> : null}
            <WebScrollSentinel
              sections={[
                {
                  onVisible: onEndReached,
                  isFetchingNextPage,
                  onScrollSignal: discoveryScrollSignal,
                },
                {
                  onVisible: ownPagination.onEndReached,
                  isFetchingNextPage: isFetchingNextOwnPage,
                  onScrollSignal: ownPagination.onScrollSignal,
                },
              ]}
            />
          </Col>
        </ScreenContainer>
      </BigFooterShell>
    );
  }

  // Signed-in catalog on native: the BoundedList FlatList is
  // the scroll owner, exactly as in public mode — the shell's
  // "content" mode keeps it outside any shell ScrollView.
  return (
    <BigFooterShell footer={props.footer} scrollMode="content">
      <ScreenContainer variant="list">
        <BoundedList
          separator="none"
          contentInset="page"
          // Taps on controls inside this scroll view must land while
          // the keyboard is open instead of being consumed to
          // dismiss it.
          keyboardShouldPersistTaps="handled"
          data={rows}
          keyExtractor={(row) => recipesPageRowKey(row)}
          // The list header (the lead image) scrolls together with
          // the recipes (#188). The header sits inside the list's
          // content container, which already supplies the horizontal
          // padding. The list stays mounted while either section
          // loads — a tree swap would unmount it mid-load; the
          // loading indicators render as the sections' own rows
          // instead.
          ListHeaderComponent={
            <>
              {leadHeader}
              {pageHeader}
            </>
          }
          renderItem={({ item: row }) => renderRow(row)}
          onEndReached={handleListEndReached}
          onScroll={handleListScroll}
          onEndReachedThreshold={onEndReachedThreshold}
          onLayout={handleListLayout}
          onContentSizeChange={handleListContentSizeChange}
          ListFooterComponent={
            isFetchingNextPage && !discoveryLoadMoreErrorMessage ? <LoadingOwnRows /> : undefined
          }
        />
      </ScreenContainer>
    </BigFooterShell>
  );
}

/**
 * Loading-row compositions (Stephen's tranche rule, 2026-10-29):
 * the row itself (MediaRow + RatingStars) moved to the shared
 * internal recipeRow.tsx in #657 when HomePage became its
 * second consumer; the loading rows in its shape stay here.
 */

// The dummy skeleton rows for a loading section (#278,
// tranche 4): exactly 3 per section, from a frozen module-level
// constant — never generated per render (the
// CheckboxSelectList convention).
const discoveryCardKeyExtractor = (item: RecipesPageDiscoveryItem) => item.id;

const LOADING_ROW_KEYS = ["loading-1", "loading-2", "loading-3"] as const;

/**
 * A loading own section's rows: 3 dummy rows in the MediaRow
 * shape, rendered as LoadingMediaRows — the widget owns the
 * skeleton's shape (an elevated card holding a 64dp box bone
 * where the thumbnail sits and title/subtitle bones at the
 * row's text sizes, the region marked busy), no link and no
 * real content.
 */
const LOADING_CARD_TITLE = "Recipe";
const LOADING_CARD_HREF = "/loading";

const LoadingOwnRows: FC = () => {
  return (
    <>
      {LOADING_ROW_KEYS.map((key) => (
        <LoadingMediaRow key={key} />
      ))}
    </>
  );
}

/**
 * A loading discovery/public section's rows: 3 DiscoveryCards
 * in their loading state (the widget's own skeleton — thumbnail
 * box and text bones in the card's geometry, no link). The
 * `section` variant is the unified list's form, where each card
 * sits in a Col with a trailing Spacer (its bottom separation);
 * the `standalone`
 * variant is the public catalog's own layouts, where the cards
 * render bare in the column's gap rhythm.
 */
const LoadingDiscoveryRows: FC<{variant?: "section" | "standalone"}> = ({variant = "standalone"}) => {
  return (
    <>
      {LOADING_ROW_KEYS.map((key) =>
        variant === "section" ? (
          <Col key={key}>
            <DiscoveryCard title={LOADING_CARD_TITLE} href={LOADING_CARD_HREF} loading />
            <Spacer y="m" />
          </Col>
        ) : (
          <DiscoveryCard
            key={key}
            title={LOADING_CARD_TITLE}
            href={LOADING_CARD_HREF}
            loading
          />
        ),
      )}
    </>
  );
}
