import {
  discoveryFeedInfiniteQueryOptions,
  publicRecipeDiscoveryInfiniteQueryOptions,
  queryKeys,
  recipeListInfiniteQueryOptions,
  recipeSearchHelp,
  sharedWithMeInfiniteQueryOptions,
  useAuth,
  useDiscoveryCardActions,
  useRecipeListFilters,
  type AppShellPageRootHeader,
  type RecipeBrowseMode,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useInfiniteQuery, useQuery} from '@tanstack/react-query';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {RecipesListView} from '../hosts/recipes/RecipesListView';
import {eciperay} from '../lib/api';
import {useRootHeaderRegistration} from '../navigation/rootHeader';
import type {RecipesStackParamList} from '../navigation/types';

type Props = {
  navigation?: NativeStackScreenProps<
    RecipesStackParamList,
    'RecipesList'
  >['navigation'];
};

// No flex wrapper around the list host (#815): the DS RecipesPage's
// own root is the bounded flex frame (its ScreenContainer is a
// non-scrollable shell with flex: 1 and minHeight: "100%"), and this
// screen's navigation container bounds it directly — the same direct
// composition the other screens use for their DS pages.

// No delete wiring lives here anymore: @spudly/ui 1.8.0 removed the
// list row's Delete action (and its `onRecipeDelete` prop), so deleting
// a recipe happens on the recipe detail screen, which already exposes
// it through RecipeDetailPage's `onDeletePress`. Row navigation needs
// no wiring either since 1.15.0: the rows are links carrying their
// deep-link hrefs (#248), so this screen no longer takes a navigation
// prop.
//
// The unified browse (#412, mirroring the web host in #409): this
// screen drives the page's three infinite queries — the user's own
// recipes, the recipes shared with them, and the public discovery
// catalog — all from the one `useRecipeListFilters` state, so the
// page's single search state governs every section. Since the
// single-search adoption (#806, DS #973) the DS page renders no
// search field of its own — filtering lives in the search query's
// syntax (#611). On the web the shell header search drives this
// state; on native the shell's root header does (#1057, DS #1311):
// this screen registers its header as data (title, the expanding
// search, and the discovery-deck toggle) with the TabNavigator,
// and the DS RootHeaderBar renders it — wired to the same
// `controls` pair the list view already receives. The library
// header this replaced (#888's setOptions host) is retired.
export const RecipesScreen = ({navigation}: Props) => {
  const {i18n} = useLingui();
  const {filters, controls} = useRecipeListFilters();
  const {session} = useAuth();
  const userId = session?.user.id ?? 'anonymous';

  // Discovery card actions + the viewer's saved list (#794 tranche
  // 2): the shared client hook owns the saved/following state and
  // the four actions both hosts pass into their discovery items.
  const {savedRecipes, actionsFor} = useDiscoveryCardActions({
    client: eciperay,
    userId,
    enabled: session !== null,
    labels: {
      save: i18n._({id: 'discover.actionSave', message: 'Save'}),
      unsave: i18n._({id: 'discover.actionUnsave', message: 'Unsave'}),
      notInterested: i18n._({
        id: 'discover.actionNotInterested',
        message: 'Not interested',
      }),
      showLess: i18n._({
        id: 'discover.actionShowLess',
        message: 'Show less like this',
      }),
      follow: i18n._({id: 'discover.actionFollow', message: 'Follow author'}),
      unfollow: i18n._({
        id: 'discover.actionUnfollow',
        message: 'Unfollow author',
      }),
    },
  });
  // Own-library browse mode (#794 tranche 3 host adoption): the
  // screen owns the mode state; A–Z applies the server title sort
  // (the tranche-3 foundation) so letter groups stay correct across
  // pages, and leaving A–Z restores the default sort when the title
  // sort is still active. Native has no location state (#468 is a
  // web-router pattern), so the mode is in-memory screen state.
  const [browseMode, setBrowseMode] = useState<RecipeBrowseMode>('all');
  const browseModeRef = useRef(browseMode);
  const handleBrowseModeChange = useCallback(
    (mode: RecipeBrowseMode) => {
      const previous = browseModeRef.current;
      browseModeRef.current = mode;
      setBrowseMode(mode);
      if (mode === 'a-z') {
        controls.onSortChange('title');
        controls.onSortDirChange('asc');
      } else if (previous === 'a-z' && filters.sort === 'title') {
        controls.onSortChange('newest');
        controls.onSortDirChange('desc');
      }
    },
    [controls, filters.sort],
  );

  // By-ingredient mode (#794 tranche 3): the picker is fed by the
  // ingredient-names endpoint, filtered client-side by its search
  // text; a selection applies the existing `ingredient` filter and
  // removing it clears that filter.
  const [ingredientSearchText, setIngredientSearchText] = useState('');
  const ingredientNamesQuery = useQuery({
    queryKey: queryKeys.ingredientNames(userId),
    queryFn: () => eciperay.recipes.listIngredientNames(),
    enabled: browseMode === 'ingredient' && session !== null,
  });
  const selectedIngredient = (filters.ingredient ?? '').trim();
  const ingredientPicker = {
    searchText: ingredientSearchText,
    onSearchTextChange: setIngredientSearchText,
    options: (ingredientNamesQuery.data ?? [])
      .filter(
        name =>
          name !== selectedIngredient &&
          name
            .toLowerCase()
            .includes(ingredientSearchText.trim().toLowerCase()),
      )
      .map(name => ({id: name, label: name})),
    isSearching: ingredientNamesQuery.isLoading,
    selectedItem: selectedIngredient
      ? {id: selectedIngredient, label: selectedIngredient}
      : null,
    onSelectItem: (id: string) => {
      controls.onIngredientChange(id);
      setIngredientSearchText('');
    },
    onRemoveSelectedItem: () => {
      controls.onIngredientChange('');
    },
    placeholder: i18n._({
      id: 'recipes.ingredientPickerPlaceholder',
      message: 'Search ingredients…',
    }),
    searchAccessibilityLabel: i18n._({
      id: 'recipes.ingredientPickerLabel',
      message: 'Ingredient name',
    }),
    noResultsMessage: i18n._({
      id: 'recipes.ingredientPickerNoResults',
      message: 'No ingredients match.',
    }),
    searchError: ingredientNamesQuery.isError
      ? i18n._({
          id: 'recipes.ingredientPickerError',
          message: "Couldn't load ingredients.",
        })
      : null,
  };

  // The root header as data (#1057, DS #1311): title, the header
  // search (the DS RootHeaderBar renders it as the expanding
  // search — search-icon trigger, the focused field replacing the
  // bar's row, collapsing back on blur), and the toggles. The
  // swipe deck's entry (#794 tranche 5) is the one toggle:
  // signed-in viewers get it — the deck runs on the authenticated
  // ranked feed, so a signed-out composition has no deck to open
  // and registers no toggle. The header is rebuilt only when the
  // term or the session changes, so a keystroke updates the bar in
  // place instead of remounting it (which would drop the field's
  // focus mid-typing).
  const {registerRootHeader} = useRootHeaderRegistration();
  const rootHeader = useMemo<AppShellPageRootHeader>(
    () => ({
      title: 'Recipes',
      search: {
        label: i18n._({
          id: 'recipes.searchLabel',
          message: 'Search recipes',
        }),
        placeholder: i18n._({
          id: 'recipes.searchPlaceholder',
          message: 'Search recipes…',
        }),
        value: controls.search,
        onValueChange: controls.onSearchChange,
        // Filtering is live on every keystroke (the list queries
        // run on the term), so submit has nothing extra to do.
        onSubmit: () => undefined,
        searchHelp: recipeSearchHelp,
      },
      toggles:
        session !== null && navigation
          ? [
              {
                id: 'discovery-deck',
                label: i18n._({
                  id: 'discover.deckToggle',
                  message: 'Swipe deck',
                }),
                onPress: () => {
                  navigation.navigate('DiscoveryDeck');
                },
              },
            ]
          : [],
    }),
    [controls.search, controls.onSearchChange, i18n, navigation, session],
  );

  useEffect(() => {
    registerRootHeader({tabId: 'Recipes', header: rootHeader});
    return () => {
      registerRootHeader(null);
    };
  }, [registerRootHeader, rootHeader]);

  const ownQuery = useInfiniteQuery(
    recipeListInfiniteQueryOptions(params => eciperay.recipes.list(params), filters),
  );
  const sharedQuery = useInfiniteQuery(
    sharedWithMeInfiniteQueryOptions(
      params => eciperay.recipes.listSharedWithMe(params),
      filters,
    ),
  );
  // Signed-in discovery (#794 tranche 2, mirroring the web host):
  // with no search/filter active, the discovery section runs on the
  // authenticated ranked feed; with a search or filter active it
  // keeps the #611/#612 public search (hide-excluding since
  // tranche 1).
  const discoverySearchActive = Boolean(
    filters.search?.trim() ||
      filters.ingredient?.trim() ||
      filters.minCalories != null ||
      filters.maxCalories != null ||
      filters.minSatiety != null ||
      filters.maxSatiety != null,
  );
  // The ranked feed is an authenticated endpoint: a viewer with no
  // session (the signed-out composition — in the app this screen is
  // auth-gated, so that is the test/demo composition) keeps the
  // public catalog, as do search/filter queries.
  const useRankedFeed = session !== null && !discoverySearchActive;
  // The two discovery sources are separate infinite queries (only
  // one enabled at a time): a single useInfiniteQuery call over the
  // conditional options does not typecheck, because the two sources
  // carry different item and query-key types.
  const publicDiscoveryQuery = useInfiniteQuery({
    ...publicRecipeDiscoveryInfiniteQueryOptions(
      params => eciperay.recipes.listPublic(params),
      filters,
    ),
    enabled: !useRankedFeed,
  });
  const feedDiscoveryQuery = useInfiniteQuery({
    ...discoveryFeedInfiniteQueryOptions(
      params => eciperay.discovery.feed(params),
      userId,
    ),
    enabled: useRankedFeed,
  });
  const discoveryQuery = useRankedFeed
    ? feedDiscoveryQuery
    : publicDiscoveryQuery;

  const recipes = ownQuery.data?.pages.flat() ?? [];
  const sharedRecipes = sharedQuery.data?.pages.flat() ?? [];
  const discoveryRecipes = discoveryQuery.data?.pages.flat() ?? [];

  // A failed FIRST page is not a load-more failure and not an empty
  // list: with no rows loaded the page would otherwise render its
  // empty state for what is actually an error. It crosses through the
  // host as the own section's first-load error (`ownErrorMessage`);
  // once any rows are loaded, a failure is the load-more path instead.
  // The two own-section queries fail independently — either one's
  // failure surfaces, and neither hides the discovery section
  // (mirroring the web host's composition).
  const ownSectionFailed = ownQuery.isError || sharedQuery.isError;
  const ownRowCount = recipes.length + sharedRecipes.length;
  const ownErrorMessage =
    ownSectionFailed && ownRowCount === 0
      ? i18n._({
          id: 'recipes.loadError',
          message: "Couldn't load your recipes.",
        })
      : null;
  const loadMoreErrorMessage =
    ownQuery.isFetchNextPageError ||
    sharedQuery.isFetchNextPageError ||
    (ownSectionFailed && ownRowCount > 0)
      ? i18n._({
          id: 'recipes.loadMoreError',
          message: "Couldn't load more recipes.",
        })
      : null;

  const handleOwnLoadMoreRetry = useCallback(() => {
    // The error stays latched while a retry is in flight, so this
    // action stays tappable during it: cancelRefetch: false reuses
    // the in-flight retry instead of cancelling and restarting it
    // with a duplicate request. A first-page failure has no next
    // page to fetch, so it retries through refetch instead.
    if (ownQuery.isFetchNextPageError) {
      void ownQuery.fetchNextPage({cancelRefetch: false});
    } else if (ownQuery.isError) {
      void ownQuery.refetch();
    }
    if (sharedQuery.isFetchNextPageError) {
      void sharedQuery.fetchNextPage({cancelRefetch: false});
    } else if (sharedQuery.isError) {
      void sharedQuery.refetch();
    }
  }, [ownQuery, sharedQuery]);

  // The shared pagination pattern re-fires onLoadMore when a fetch
  // completes having added no rows (design-system#285) — it cannot
  // tell an empty page from a failed one, so the screen gates here:
  // each query continues only when it has a next page, is not already
  // fetching one, and has no latched next-page error; a failed next
  // page stops automatic loading for that query instead of cycling
  // retries, and the own section's load-more error row offers the
  // manual retry (#371, mirroring the web hosts in #319).
  //
  // The continuations are SPLIT by section (design-system#559): the
  // DS page runs two independent pagination instances — the discovery
  // instance drives `onLoadMore` and is gated on the discovery
  // section's own state, and the own instance drives `onOwnLoadMore`
  // and is gated on the own section's state only. Wiring every query
  // through `onLoadMore` alone leaves the own section's pagination
  // hostage to the discovery instance's gate: a discovery first-page
  // error (since #794 tranche 2, a ranked-feed failure) silences the
  // discovery instance, and with no `onOwnLoadMore` wired the own
  // instance has no continuation at all — own/shared next pages
  // never load and the own load-more error never latches.
  const loadMore = useCallback(() => {
    if (
      discoveryQuery.hasNextPage &&
      !discoveryQuery.isFetchingNextPage &&
      !discoveryQuery.isFetchNextPageError
    ) {
      void discoveryQuery.fetchNextPage();
    }
  }, [discoveryQuery]);

  const loadMoreOwn = useCallback(() => {
    if (
      ownQuery.hasNextPage &&
      !ownQuery.isFetchingNextPage &&
      !ownQuery.isFetchNextPageError
    ) {
      void ownQuery.fetchNextPage();
    }
    if (
      sharedQuery.hasNextPage &&
      !sharedQuery.isFetchingNextPage &&
      !sharedQuery.isFetchNextPageError
    ) {
      void sharedQuery.fetchNextPage();
    }
  }, [ownQuery, sharedQuery]);

  return (
    <RecipesListView
      search={controls.search}
      onSearchChange={controls.onSearchChange}
      isLoading={ownQuery.isLoading || sharedQuery.isLoading}
      recipes={recipes}
      sharedRecipes={sharedRecipes}
      savedRecipes={discoverySearchActive ? [] : savedRecipes}
      discoveryActionsFor={actionsFor}
      discoveryRecipes={discoveryRecipes}
      loadingDiscovery={discoveryQuery.isLoading}
      discoveryErrorMessage={
        discoveryQuery.isError && discoveryRecipes.length === 0
          ? i18n._({
              id: 'discover.errorMessage',
              message:
                "We couldn't load public recipes. Check your connection and try again.",
            })
          : null
      }
      ownErrorMessage={ownErrorMessage}
      isFetchingNextOwnPage={
        ownQuery.isFetchingNextPage || sharedQuery.isFetchingNextPage
      }
      isFetchingNextPage={discoveryQuery.isFetchingNextPage}
      onLoadMore={loadMore}
      onOwnLoadMore={loadMoreOwn}
      loadMoreErrorMessage={loadMoreErrorMessage}
      onLoadMoreRetry={handleOwnLoadMoreRetry}
      browseMode={browseMode}
      onBrowseModeChange={handleBrowseModeChange}
      ingredientPicker={ingredientPicker}
    />
  );
};
