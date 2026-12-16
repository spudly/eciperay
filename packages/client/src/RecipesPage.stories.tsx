/* eslint-disable max-lines -- single component's story catalog is one cohesive demo unit; splitting it across files would scatter the stories reviewers browse together (#902 T4) */
import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  RecipesPage,
  type RecipeBrowseModeValue,
  type RecipesPageDiscoveryItem,
  type RecipesPageItem,
} from './RecipesPage.js';
import {
  recipesPageDiscoveryItems,
  recipesPageGroupedSections,
  recipesPageIngredientOptions,
  recipesPageLetterSections,
  recipesPageOwnItems,
} from './recipesPageFixtures.js';

// The DS stories pass the DS-internal story-image fixture
// (storyImageWide asset import); the host stories pass a
// plain example image URL instead, the convention the other
// migrated client stories use (RecipeDetailPage, #1016).
const storyImageWide = 'https://example.com/recipes-lead.jpg';

const noop = () => {
  /* noop */
};

/**
 * Stories for the migrated RecipesPage (#1018, DS #1137),
 * adapted from the DS original beside the page copy: 22 of
 * the DS stories are carried over — every story except
 * LoadingOverlay, which composes the DS-internal
 * SkeletonOverlayFrame and is not carried over, per the
 * RecipeDetailPage #1016 / HomePage #1001 precedent (the
 * Loading story covers the skeleton state). The page renders
 * the user's own material (created + shared-with-me, shared
 * items carrying their caller-supplied badge) first, then
 * public discovery content. The page renders no search or
 * filter UI of its own: search lives in the header, and
 * filtering is expressed through the search query's syntax
 * qualifiers. Host adaptations: no DS theme global, footer
 * fixture from the host's existing `feedbackFixtures` copy,
 * fixtures from the host's `recipesPageFixtures` copy, and
 * the lead image as a plain example URL.
 */
const meta: Meta<typeof RecipesPage> = {
  title: 'Pages/RecipesPage',
  component: RecipesPage,
};

export default meta;
type Story = StoryObj<typeof RecipesPage>;

function RecipesPageDemo({
  initialSearch = '',
  ownRecipes = recipesPageOwnItems,
  discoveryRecipes = recipesPageDiscoveryItems,
  loadingOwn = false,
  loadingDiscovery = false,
  ownErrorMessage = null,
  discoveryErrorMessage = null,
  discoveryLoadMoreErrorMessage = null,
  onDiscoveryLoadMoreRetry,
  paginateOwn = false,
  isFetchingNextPage = false,
  omitDiscovery = false,
  expandedRecipeId,
  withLeadImage = false,
  withPageTitle = false,
}: {
  initialSearch?: string;
  ownRecipes?: RecipesPageItem[];
  discoveryRecipes?: RecipesPageDiscoveryItem[];
  omitDiscovery?: boolean;
  loadingOwn?: boolean;
  loadingDiscovery?: boolean;
  ownErrorMessage?: string | null;
  discoveryErrorMessage?: string | null;
  discoveryLoadMoreErrorMessage?: string | null;
  onDiscoveryLoadMoreRetry?: () => void;
  paginateOwn?: boolean;
  isFetchingNextPage?: boolean;
  expandedRecipeId?: string;
  withLeadImage?: boolean;
  withPageTitle?: boolean;
}) {
  const [search, setSearch] = useState(initialSearch);

  // The app filters server-side; the demo filters BOTH sections'
  // fixtures by the one search text so the filtered state is
  // honest about what the app would pass back for the unified
  // collection.
  const visibleOwn = ownRecipes.filter((recipe) =>
    recipe.title.toLowerCase().includes(search.toLowerCase()),
  );
  const visibleDiscovery = discoveryRecipes.filter((recipe) =>
    recipe.title.toLowerCase().includes(search.toLowerCase()),
  );

  // Own-section pagination stand-in: when the story asks for
  // it, the demo reveals the own fixtures three at a time and
  // the page's own continuation reveals the next slice — the
  // honest stand-in for the app's own next-page fetch.
  const [ownVisibleCount, setOwnVisibleCount] = useState(3);
  const pagedOwn = paginateOwn ? visibleOwn.slice(0, ownVisibleCount) : visibleOwn;
  const handleOwnLoadMore = () => {
    setOwnVisibleCount((count) => Math.min(count + 3, visibleOwn.length));
  };

  return (
    <RecipesPage
      footer={eciperayFooterFixture}
      {...(withLeadImage ? {leadImageUrl: storyImageWide} : {})}
      {...(withPageTitle ? {title: 'Recipes'} : {})}
      ownTitle="Your recipes"
      ownRecipes={pagedOwn}
      loadingOwn={loadingOwn}
      ownErrorMessage={ownErrorMessage}
      {...(paginateOwn ? {onOwnLoadMore: handleOwnLoadMore} : {})}
      {...(omitDiscovery
        ? {}
        : {
            discoveryTitle: 'Discover',
            discoveryRecipes: visibleDiscovery,
            loadingDiscovery,
            discoveryErrorMessage,
            discoveryLoadMoreErrorMessage,
            ...(onDiscoveryLoadMoreRetry ? {onDiscoveryLoadMoreRetry} : {}),
          })}
      isFetchingNextPage={isFetchingNextPage}
      onLogCookPress={noop}
      {...(expandedRecipeId
        ? {
            // The expanded row's cook-log form as data: the
            // page renders the DS RatingForm under that row,
            // which also hides that row's log-cook control.
            cookLogForm: {
              recipeId: expandedRecipeId,
              onSubmit: noop,
              onSkip: noop,
              isPending: false,
            },
          }
        : {})}
      search={search}
      onSearchChange={setSearch}
    />
  );
}

export const Default: Story = {
  // The populated unified page: own + shared (badged) recipes
  // first under "Your recipes", then public discovery content
  // under "Discover".
  render: () => <RecipesPageDemo />,
};

export const WithPageTitle: Story = {
  // Page title: the signed-in host supplies its page heading
  // as the `title` prop and the page renders it as the DS
  // page heading above the own section.
  render: () => <RecipesPageDemo withPageTitle />,
};

export const WithLeadImage: Story = {
  // Photography-led lead: the host-supplied lead image renders
  // as the hero above the catalog.
  render: () => <RecipesPageDemo withLeadImage />,
};

export const Filtered: Story = {
  render: () => <RecipesPageDemo initialSearch="chicken" />,
};

export const Empty: Story = {
  // Both sections empty: each collapses to its own empty state
  // under its heading — the own section does not disappear.
  render: () => <RecipesPageDemo initialSearch="quiche" />,
};

export const Loading: Story = {
  render: () => (
    <RecipesPageDemo loadingOwn loadingDiscovery ownRecipes={[]} discoveryRecipes={[]} />
  ),
};

export const LoadingMore: Story = {
  // The pagination-in-flight state: rows stay rendered and the
  // footer skeleton shows below them while the discovery
  // section's next page loads.
  render: () => <RecipesPageDemo isFetchingNextPage />,
};

export const ExpandedAccessory: Story = {
  // The first recipe: a later row's accessory would fall below
  // the fixed viewport, so the expanded row is the one visible
  // in the initial frame.
  render: () => <RecipesPageDemo expandedRecipeId="tuscan-chicken" />,
};

export const OwnOnly: Story = {
  // Own material only: the host omits the discovery props
  // entirely, so no discovery heading or empty state renders
  // at all — the own rows are the whole list.
  render: () => <RecipesPageDemo omitDiscovery />,
};

export const DiscoveryOnly: Story = {
  // Discovery only (the user has no own/shared recipes yet):
  // the own section collapses to its empty state rather than
  // disappearing, and the public content renders below it.
  render: () => <RecipesPageDemo ownRecipes={[]} />,
};

export const DiscoveryWithActions: Story = {
  // Per-card actions: every discovery item carries the host's
  // two generic actions, so each card renders its overflow-menu
  // button; items without actions render none.
  render: () => (
    <RecipesPageDemo
      ownRecipes={[]}
      discoveryRecipes={recipesPageDiscoveryItems.map((item) => ({
        ...item,
        // The pinned @spudly/ui's action shape is id / label /
        // onSelect only (the DS main stories' icon / pressed
        // fields postdate the pinned release).
        actions: [
          {id: 'hide', label: 'Hide this recipe', onSelect: noop},
          {id: 'show-less', label: 'Show less like this', onSelect: noop},
        ],
      }))}
    />
  ),
};

export const DiscoveryError: Story = {
  // Section independence: the discovery load failed, so its
  // section shows the error alert — the user's own recipes
  // above it render untouched.
  render: () => (
    <RecipesPageDemo
      discoveryRecipes={[]}
      discoveryErrorMessage="We couldn't load public recipes. Check your connection and try again."
    />
  ),
};

export const DiscoveryLoadMoreError: Story = {
  // Discovery next-page failure: the discovery rows stay
  // rendered and an error row with a retry action follows them.
  render: () => (
    <RecipesPageDemo
      discoveryLoadMoreErrorMessage="We couldn't load more public recipes. Check your connection and try again."
      onDiscoveryLoadMoreRetry={noop}
    />
  ),
};

export const OwnLoadMoreWhileDiscoveryError: Story = {
  // Decoupled pagination: discovery is in its first-page error
  // state, yet the own section still paginates — the demo
  // reveals its own recipes three at a time through the page's
  // own continuation, which the discovery error cannot gate.
  render: () => (
    <RecipesPageDemo
      paginateOwn
      discoveryRecipes={[]}
      discoveryErrorMessage="We couldn't load public recipes. Check your connection and try again."
    />
  ),
};

/**
 * The browse-modes demo: the demo holds the mode the way the
 * host holds it in its browse state, regroups its fixtures
 * per mode (the host's grouping computation), and feeds the
 * ingredient picker its options for the current search text —
 * the page only renders and reports.
 */
function BrowseModesDemo({
  initialMode = 'categories',
}: {
  initialMode?: RecipeBrowseModeValue;
}) {
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<RecipeBrowseModeValue>(initialMode);
  const [ingredientSearch, setIngredientSearch] = useState('ch');
  const [selectedIngredientId, setSelectedIngredientId] = useState<string | null>(
    'chicken',
  );
  const selectedIngredient =
    recipesPageIngredientOptions.find(
      (option) => option.id === selectedIngredientId,
    ) ?? null;

  const ownSections =
    mode === 'categories'
      ? recipesPageGroupedSections
      : mode === 'az'
        ? recipesPageLetterSections
        : undefined;
  const visibleByIngredient =
    selectedIngredientId === 'chicken'
      ? recipesPageOwnItems.filter((item) =>
          item.title.toLowerCase().includes('chicken'),
        )
      : recipesPageOwnItems;

  return (
    <RecipesPage
      footer={eciperayFooterFixture}
      ownTitle="Your recipes"
      {...(ownSections
        ? {ownSections}
        : {
            ownRecipes:
              mode === 'ingredient' ? visibleByIngredient : recipesPageOwnItems,
          })}
      browseMode={mode}
      onBrowseModeChange={setMode}
      ingredientPicker={{
        searchText: ingredientSearch,
        onSearchTextChange: setIngredientSearch,
        options: recipesPageIngredientOptions.filter((option) =>
          option.label.toLowerCase().includes(ingredientSearch.toLowerCase()),
        ),
        selectedItem: selectedIngredient,
        onSelectItem: setSelectedIngredientId,
        onRemoveSelectedItem: () => {
          setSelectedIngredientId(null);
        },
        placeholder: 'Search ingredients',
        searchAccessibilityLabel: 'Ingredient',
      }}
      onLogCookPress={noop}
      search={search}
      onSearchChange={setSearch}
    />
  );
}

export const GroupedOwnSections: Story = {
  // Grouped own sections: the own area renders the host's
  // groups under their own headings instead of the flat list;
  // discovery is omitted so the groups are the whole page.
  render: () => (
    <RecipesPage
      footer={eciperayFooterFixture}
      ownTitle="Your recipes"
      ownSections={recipesPageGroupedSections}
      onLogCookPress={noop}
      search=""
      onSearchChange={noop}
    />
  ),
};

export const BrowseModes: Story = {
  // The browse-mode switcher: the DS-owned switcher sits above
  // the own section with the host's mode labels; switching
  // modes regroups the own area (Categories here on open).
  render: () => <BrowseModesDemo />,
};

export const IngredientMode: Story = {
  // Ingredient mode: the picker slot renders under the
  // switcher — the host's options for the current search text,
  // with the selected ingredient applied as a chip.
  render: () => <BrowseModesDemo initialMode="ingredient" />,
};

export const DiscoveryMasonry: Story = {
  // Web discovery masonry: on web the discovery section renders
  // through MasonryGrid with DiscoveryCard per item; on native
  // the same props keep the list rendering.
  render: () => <RecipesPageDemo />,
};

// The public variant's catalog: the signed-out catalog gets
// the same web masonry treatment as the signed-in discovery
// section.
function PublicCatalogDemo({
  recipes = recipesPageDiscoveryItems,
  loading = false,
  errorMessage = null,
  emptyMessage,
}: {
  recipes?: RecipesPageDiscoveryItem[];
  loading?: boolean;
  errorMessage?: string | null;
  emptyMessage?: string;
}) {
  const [search, setSearch] = useState('');
  return (
    <RecipesPage
      footer={eciperayFooterFixture}
      variant="public"
      title="Public recipes"
      recipes={recipes}
      loading={loading}
      errorMessage={errorMessage}
      {...(emptyMessage ? {emptyMessage} : {})}
      search={search}
      onSearchChange={setSearch}
    />
  );
}

export const PublicCatalog: Story = {
  // Public catalog, populated: the guest catalog renders
  // through MasonryGrid on web, cards as real anchors.
  render: () => <PublicCatalogDemo />,
};

export const PublicCatalogLoading: Story = {
  // Public catalog loading: the grid's masonry skeleton.
  render: () => <PublicCatalogDemo loading recipes={[]} />,
};

export const PublicCatalogEmpty: Story = {
  render: () => <PublicCatalogDemo recipes={[]} emptyMessage="No public recipes yet." />,
};

export const PublicCatalogError: Story = {
  render: () => (
    <PublicCatalogDemo
      recipes={[]}
      errorMessage="We couldn't load public recipes. Check your connection and try again."
    />
  ),
};
