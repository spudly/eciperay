import React from 'react';
import {Linking} from 'react-native';
import {fireEvent, waitFor, act} from '@testing-library/react-native';
import type {QueryClient} from '@tanstack/react-query';
import {
  DISCOVER_ERROR_MESSAGE,
  queryKeys,
  RECIPE_LIST_PAGE_SIZE,
} from '@eciperay/client';

import {
  makePublicRecipeDiscoveryItem,
  makeRecipeDetail,
} from '../__tests__/fixtures/recipe';
import {
  flushQueryClient,
  makeQueryClient,
  renderWithProviders,
} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import {recipeHref} from '../lib/deepLinks';

import {
  RootHeaderContext,
  type RootHeaderRegistration,
} from '../navigation/rootHeader';

import {RecipesScreen} from './RecipesScreen';

import type {RecipesListView} from '../hosts/recipes/RecipesListView';
import type {TestInstance} from 'test-renderer';

jest.mock('../lib/api');

type RealListViewProps = Parameters<typeof RecipesListView>[0];

// The signed-in composition (#794 tranche 2) is driven by the auth
// session: the default session is null (the signed-out composition
// every pre-tranche test renders), and the signed-in describe at the
// bottom of this file swaps in a session through this mock.
const mockUseAuth = jest.fn(
  (): {session: {user: {id: string}} | null; isLoading: boolean} => ({
    session: null,
    isLoading: false,
  }),
);

jest.mock('@eciperay/client', () => ({
  ...jest.requireActual('@eciperay/client'),
  useAuth: () => mockUseAuth(),
}));

// The props the screen most recently passed its list view, captured by
// the wrapper mock below. Since @spudly/ui 6.x the load-more error row
// sits after a full page of own rows, beyond the virtualized list's
// rendered window in Jest, so the screen-level retry contract is
// exercised by invoking the view's onLoadMoreRetry prop and reading
// its loadMoreErrorMessage prop — the row's own rendering and press
// are pinned in RecipesListView's tests, where the row is in window.
type CapturedListViewProps = {
  loadMoreErrorMessage?: string | null;
  ownErrorMessage?: string | null;
  onLoadMoreRetry?: () => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  sharedRecipes?: unknown[];
  discoveryRecipes?: unknown[];
  discoveryErrorMessage?: string | null;
  loadingDiscovery?: boolean;
  isFetchingNextOwnPage?: boolean;
  browseMode?: RealListViewProps['browseMode'];
  onBrowseModeChange?: RealListViewProps['onBrowseModeChange'];
  ingredientPicker?: RealListViewProps['ingredientPicker'];
};

let mockListViewProps: CapturedListViewProps | null = null;

jest.mock('../hosts/recipes/RecipesListView', () => {
  const actual = jest.requireActual<
    typeof import('../hosts/recipes/RecipesListView')
  >('../hosts/recipes/RecipesListView');
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    RecipesListView: (props: Parameters<typeof actual.RecipesListView>[0]) => {
      mockListViewProps = props;
      return React.createElement(actual.RecipesListView, props);
    },
  };
});

// The root header the screen most recently registered with the
// shell (#1057, DS #1311), captured by the provider harness below:
// the screen no longer pushes a library header through setOptions —
// it registers its header as data and the DS RootHeaderBar renders
// it, so the header contract is asserted on the registration.
let mockRootHeader: RootHeaderRegistration | null = null;

const renderWithRootHeaderCapture = async (
  ui: React.ReactElement,
  client?: QueryClient,
) => {
  mockRootHeader = null;
  const registerRootHeader = jest.fn(
    (registration: RootHeaderRegistration | null) => {
      mockRootHeader = registration;
    },
  );
  const result = await renderWithProviders(
    <RootHeaderContext.Provider value={{registerRootHeader}}>
      {ui}
    </RootHeaderContext.Provider>,
    client,
  );
  return {...result, registerRootHeader};
};

const mockList = eciperay.recipes.list as jest.Mock;
const mockListSharedWithMe = eciperay.recipes.listSharedWithMe as jest.Mock;
const mockListPublic = eciperay.recipes.listPublic as jest.Mock;
const mockDelete = eciperay.recipes.delete as jest.Mock;
const mockFeed = eciperay.discovery.feed as jest.Mock;
const mockListIngredientNames = eciperay.recipes
  .listIngredientNames as jest.Mock;

// RNTL v14 renders host elements only: the list is the host scroll view
// that receives the FlatList onEndReached prop.
const findList = (container: TestInstance) =>
  container.queryAll(node => typeof node.props?.onEndReached === 'function')[0];

const triggerEndReached = async (list: {
  props: {onEndReached?: () => void; onScroll?: (event: unknown) => void};
}) => {
  await act(async () => {
    // Since @spudly/ui 9.2.1 the DS catalog pagination guards
    // end-reached against mount-time fires (DS #570): the handler
    // is swallowed until a real scroll arms pagination. Drive a
    // scroll with a non-zero offset and content longer than the
    // viewport first, exactly as a user reaching the end would.
    list.props.onScroll?.({
      nativeEvent: {
        contentOffset: {x: 0, y: 120},
        contentSize: {width: 400, height: 2000},
        layoutMeasurement: {width: 400, height: 800},
      },
    });
    list.props.onEndReached?.();
  });
};

// Since @spudly/ui 1.15.0 the list rows are links (#248): a row is
// found by its accessible label (the recipe title) rather than by
// text, and pressing it opens the recipe's deep link through
// Linking — the screen itself takes no navigation prop anymore.
describe('RecipesScreen', () => {
  beforeEach(() => {
    mockListViewProps = null;
    mockList.mockResolvedValue([]);
    mockListSharedWithMe.mockResolvedValue([]);
    mockListPublic.mockResolvedValue([]);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  test('renders list when the form picker cache holds a flat recipe array', async () => {
    // Regression (#172): the meal-form picker caches a flat RecipeDetail[]
    // on its own key; the infinite list must not read it as {pages, ...}
    // (hasNextPage crashed reading .length of undefined pages).
    mockList.mockResolvedValue([makeRecipeDetail({title: 'Pasta'})]);
    const client = makeQueryClient();
    client.setQueryData(queryKeys.recipeFormSearch('picker'), [
      makeRecipeDetail({title: 'PickerCached'}),
    ]);
    const {findByLabelText} = await renderWithProviders(
      <RecipesScreen />,
      client,
    );
    expect(await findByLabelText('Pasta')).toBeTruthy();
  });

  test('renders no in-page search input (#806)', async () => {
    mockList.mockResolvedValue([makeRecipeDetail({title: 'Pasta'})]);
    const {findByLabelText, queryByPlaceholderText} =
      await renderWithProviders(<RecipesScreen />);
    // The screen still renders its recipes, but the single-search
    // adoption removed the page's search field: on native the
    // search field lives in the shell's root header (#1311 — see
    // the header-registration test below), not in the page, so no in-page
    // field renders here (this render passes no navigation).
    expect(await findByLabelText('Pasta')).toBeTruthy();
    expect(queryByPlaceholderText('Search recipes…')).toBeNull();
    expect(mockListViewProps?.search).toBe('');
    expect(typeof mockListViewProps?.onSearchChange).toBe('function');
  });

  test('registers its root header with the shell as data (#1057, DS #1311)', async () => {
    // The root header: the screen registers title + the expanding
    // header search + toggles as data with the TabNavigator, and
    // the shell's DS RootHeaderBar renders it — no library header
    // options are pushed. The search data is wired to the same
    // search state the list view receives.
    const navigation = {
      navigate: jest.fn(),
    } as unknown as Parameters<typeof RecipesScreen>[0]['navigation'];
    const {registerRootHeader} = await renderWithRootHeaderCapture(
      <RecipesScreen navigation={navigation} />,
    );

    expect(registerRootHeader).toHaveBeenCalled();
    expect(mockRootHeader?.tabId).toBe('Recipes');
    expect(mockRootHeader?.header.title).toBe('Recipes');
    expect(mockRootHeader?.header.search?.label).toBe('Search recipes');
    expect(mockRootHeader?.header.search?.placeholder).toBe(
      'Search recipes…',
    );
    expect(mockRootHeader?.header.search?.value).toBe('');
    expect(mockRootHeader?.header.search?.searchHelp).toBeDefined();
    // Signed out: no deck toggle (the deck runs on the
    // authenticated ranked feed).
    expect(mockRootHeader?.header.toggles).toEqual([]);

    // Submit is a no-op: filtering is live on every keystroke.
    mockRootHeader?.header.search?.onSubmit();

    await act(async () => {
      mockRootHeader?.header.search?.onValueChange('pasta');
    });
    await waitFor(() => {
      expect(mockListViewProps?.search).toBe('pasta');
    });
  });

  test('clears its root header registration on unmount (#1057, DS #1311)', async () => {
    const {registerRootHeader, unmount} =
      await renderWithRootHeaderCapture(<RecipesScreen />);
    expect(mockRootHeader?.tabId).toBe('Recipes');

    await unmount();

    expect(registerRootHeader).toHaveBeenLastCalledWith(null);
    expect(mockRootHeader).toBeNull();
  });

  test('shows recipe thumbnail when imageUrl is present', async () => {
    mockList.mockResolvedValue([
      makeRecipeDetail({
        title: 'Cake',
        imageUrl: 'https://cdn.example/cake.jpg',
      }),
    ]);
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
    );
    await findByLabelText('Cake');
    expect(container.queryAll(node => node.type === 'Image')[0]).toBeTruthy();
  });

  test('shows recipes from API with cook time', async () => {
    mockList.mockResolvedValue([
      makeRecipeDetail({title: 'Pasta', cookTimeMin: 25}),
    ]);
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);
    expect(await findByLabelText(/25 min/)).toBeTruthy();
  });

  test('shows recipes without cook time', async () => {
    mockList.mockResolvedValue([
      makeRecipeDetail({title: 'Salad', cookTimeMin: null, totalTimeMin: null}),
    ]);
    const {findByLabelText, queryByLabelText} = await renderWithProviders(
      <RecipesScreen />,
    );
    expect(await findByLabelText('Salad')).toBeTruthy();
    expect(queryByLabelText(/min/)).toBeNull();
  });

  test('shows recipes from API', async () => {
    mockList.mockResolvedValue([
      makeRecipeDetail({title: 'Pasta', cookTimeMin: null}),
    ]);
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);
    expect(await findByLabelText('Pasta')).toBeTruthy();
  });

  test('opens the recipe deep link on card press', async () => {
    mockList.mockResolvedValue([
      makeRecipeDetail({id: 'recipe-1', title: 'Tacos'}),
    ]);
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);
    await fireEvent.press(await findByLabelText('Tacos'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      recipeHref({id: 'recipe-1', slug: 'test-recipe'}),
    );
  });

  test('shows loading state while fetching', async () => {
    jest.useFakeTimers();
    mockList.mockImplementation(
      () =>
        new Promise(() => {
          /* never resolves */
        }),
    );
    const {container} = await renderWithProviders(<RecipesScreen />);

    await act(() => {
      jest.advanceTimersByTime(100);
    });

    // @spudly/ui 10 renders loading rows as skeleton cards marked busy
    // (DS #278 loading scope) — there is no labelled spinner.
    expect(
      container.queryAll(
        node =>
          (node.props.accessibilityState as {busy?: boolean} | undefined)
            ?.busy === true,
      ).length,
    ).toBeGreaterThan(0);
    jest.useRealTimers();
  });

  test('loads more recipes when the list end is reached', async () => {
    const firstPage = Array.from({length: 20}, (_, index) =>
      makeRecipeDetail({id: `recipe-${index}`, title: `Recipe ${index}`}),
    );
    mockList.mockImplementation(async (params?: {offset?: number}) => {
      if (params?.offset === 0) {
        return firstPage;
      }
      return [makeRecipeDetail({id: 'recipe-20', title: 'Recipe 20'})];
    });
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
    );
    await findByLabelText('Recipe 0');
    const list = findList(container);
    await triggerEndReached(list);
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith({
        limit: RECIPE_LIST_PAGE_SIZE,
        offset: RECIPE_LIST_PAGE_SIZE,
        sort: 'newest',
        sortDir: 'desc',
      });
    });
  });

  test('does not load more when there is no next page', async () => {
    mockList.mockResolvedValue([makeRecipeDetail({title: 'Only Recipe'})]);
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
    );
    await findByLabelText('Only Recipe');
    await triggerEndReached(findList(container));
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledTimes(1);
    });
  });

  test('does not fetch the next page when end is reached before any scroll', async () => {
    // Regression (DS #570): a mount-time end-reached fire — before
    // any scroll has armed pagination — must not fetch the next
    // page, even when a next page exists. Unlike the other
    // end-reached tests this one deliberately does NOT drive
    // onScroll first (see triggerEndReached for the armed path).
    const firstPage = Array.from({length: 20}, (_, index) =>
      makeRecipeDetail({id: `recipe-${index}`, title: `Recipe ${index}`}),
    );
    mockList.mockImplementation(async (params?: {offset?: number}) => {
      if (params?.offset === 0) {
        return firstPage;
      }
      return [makeRecipeDetail({id: 'recipe-20', title: 'Recipe 20'})];
    });
    const client = makeQueryClient();
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
      client,
    );
    await findByLabelText('Recipe 0');
    const list = findList(container);
    await act(async () => {
      list.props.onEndReached?.();
    });
    await act(async () => {
      await flushQueryClient(client);
    });
    expect(mockList).toHaveBeenCalledTimes(1);
  });

  test('shows loading footer while fetching next page', async () => {
    const firstPage = Array.from({length: 20}, (_, index) =>
      makeRecipeDetail({id: `recipe-${index}`, title: `Recipe ${index}`}),
    );
    let resolveSecondPage!: (
      value: ReturnType<typeof makeRecipeDetail>[],
    ) => void;
    const secondPagePromise = new Promise<
      ReturnType<typeof makeRecipeDetail>[]
    >(resolve => {
      resolveSecondPage = resolve;
    });
    mockList.mockImplementation(async (params?: {offset?: number}) => {
      if (params?.offset === 0) {
        return firstPage;
      }
      return secondPagePromise;
    });
    const client = makeQueryClient();
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
      client,
    );
    await findByLabelText('Recipe 0');
    const list = findList(container);
    await triggerEndReached(list);
    // Since the unified browse (#412) the own section's fetching
    // state crosses as the page's `isFetchingNextOwnPage` row, which
    // follows all 20 own rows in the virtualized list — outside
    // Jest's rendered window — so the screen-level contract is the
    // prop it passes its view (captured by the wrapper mock above);
    // the row's own rendering with a short list is pinned in
    // RecipesListView's tests, where the row is in window.
    await waitFor(() => {
      expect(mockListViewProps?.isFetchingNextOwnPage).toBe(true);
    });
    await act(async () => {
      resolveSecondPage([
        makeRecipeDetail({id: 'recipe-20', title: 'Recipe 20'}),
      ]);
      await flushQueryClient(client);
    });
    await waitFor(() => {
      expect(mockListViewProps?.isFetchingNextOwnPage).toBe(false);
    });
  });

  test('does not fetch again while already loading more', async () => {
    const firstPage = Array.from({length: 20}, (_, index) =>
      makeRecipeDetail({id: `recipe-${index}`, title: `Recipe ${index}`}),
    );
    mockList.mockImplementation(async (params?: {offset?: number}) => {
      if (params?.offset === 0) {
        return firstPage;
      }
      return new Promise(() => {
        /* never resolves */
      });
    });
    const client = makeQueryClient();
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
      client,
    );
    await findByLabelText('Recipe 0');
    const list = findList(container);
    await triggerEndReached(list);
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledTimes(2);
    });
    await act(async () => {
      await flushQueryClient(client);
    });
    await triggerEndReached(list);
    expect(mockList).toHaveBeenCalledTimes(2);
  });

  test('shows empty state when no recipes match search', async () => {
    mockList.mockImplementation(async (params?: {search?: string}) => {
      if (params?.search === 'Nonexistent Recipe') {
        return [];
      }
      return [makeRecipeDetail({title: 'Pasta'})];
    });
    const {findByLabelText, getByText} =
      await renderWithProviders(<RecipesScreen />);
    await findByLabelText('Pasta');
    // No search field exists on the page anymore (#806): drive the
    // screen's search state through the onSearchChange it passes its
    // list view — the pair is the contract the DS page used to drive
    // from its own field.
    await act(async () => {
      mockListViewProps?.onSearchChange?.('Nonexistent Recipe');
    });
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith({
        search: 'Nonexistent Recipe',
        limit: RECIPE_LIST_PAGE_SIZE,
        offset: 0,
        sort: 'relevance',
        sortDir: 'desc',
      });
    });
    await waitFor(() => {
      expect(getByText('No recipes found.')).toBeTruthy();
    });
  });

  test('a failed next page stops automatic retries and offers a manual retry', async () => {
    // Regression (#371): the DS page's end-reached signal re-fires
    // when a fetch adds no rows and cannot tell a failed page from an
    // empty one, so an ungated onLoadMore cycles automatic retries
    // after a next-page failure. The screen gates on the latched
    // fetch-next-page error and surfaces a manual retry instead.
    const firstPage = Array.from({length: RECIPE_LIST_PAGE_SIZE}, (_, index) =>
      makeRecipeDetail({id: `recipe-${index}`, title: `Recipe ${index}`}),
    );
    mockList.mockImplementation(async (params?: {offset?: number}) => {
      if (params?.offset === 0) {
        return firstPage;
      }
      throw new Error('Next page failed');
    });
    const client = makeQueryClient();
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
      client,
    );
    await findByLabelText('Recipe 0');
    const list = findList(container);

    // The first end-reached signal fetches the next page, which
    // fails and latches the fetch-next-page error. Since
    // @spudly/ui 6.x the failure surfaces as the page's own-section
    // load-more error row (the screen passes it through the host's
    // loadMoreErrorMessage / onLoadMoreRetry props); the row sits
    // after the page of own rows, beyond the virtualized list's
    // rendered window in Jest, so its rendering and its "Try
    // again" press (issued with cancelRefetch: false, reusing an
    // in-flight retry instead of duplicating it) are pinned in
    // RecipesListView's tests, where the row is in the window.
    // The screen-level half of the contract is the latch below.
    await triggerEndReached(list);
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledTimes(2);
    });

    // Further end-reached signals must not cycle automatic retries
    // while the failed page is latched.
    await triggerEndReached(list);
    await triggerEndReached(list);
    await act(async () => {
      await flushQueryClient(client);
    });
    expect(mockList).toHaveBeenCalledTimes(2);
  });

  test('a manual retry fetches the failed page once, dedupes while in flight, and clears the error on recovery', async () => {
    // The retry half of the #371 contract, restored at screen level:
    // the latch test above stops at the latched error because the
    // page's error row is beyond the virtualized list's rendered
    // window in Jest — so this test drives the retry through the
    // props the screen passes its list view (captured by the wrapper
    // mock at the top of this file), which is exactly what the row's
    // "Try again" press invokes in the view's own tests.
    const firstPage = Array.from({length: RECIPE_LIST_PAGE_SIZE}, (_, index) =>
      makeRecipeDetail({id: `recipe-${index}`, title: `Recipe ${index}`}),
    );
    let failNextPage = true;
    let heldRetry: Promise<ReturnType<typeof makeRecipeDetail>[]> | null = null;
    mockList.mockImplementation(async (params?: {offset?: number}) => {
      if (params?.offset === 0) {
        return firstPage;
      }
      if (failNextPage) {
        throw new Error('Next page failed');
      }
      if (heldRetry) {
        return heldRetry;
      }
      return [makeRecipeDetail({id: 'recipe-20', title: 'Recipe 20'})];
    });
    const client = makeQueryClient();
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
      client,
    );
    await findByLabelText('Recipe 0');
    const list = findList(container);

    // The next page fails and the error latches onto the view's props.
    await triggerEndReached(list);
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(mockListViewProps?.loadMoreErrorMessage).toBe(
        "Couldn't load more recipes.",
      );
    });

    // The manual retry fetches the failed page again. The retry is
    // held in flight: the error stays latched while it runs (so the
    // row and its action stay up), exactly as the pre-6.x alert did.
    failNextPage = false;
    let resolveHeldRetry!: (
      value: ReturnType<typeof makeRecipeDetail>[],
    ) => void;
    heldRetry = new Promise<ReturnType<typeof makeRecipeDetail>[]>(resolve => {
      resolveHeldRetry = resolve;
    });
    await act(async () => {
      mockListViewProps?.onLoadMoreRetry?.();
    });
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledTimes(3);
    });
    expect(mockListViewProps?.loadMoreErrorMessage).toBe(
      "Couldn't load more recipes.",
    );

    // A retry invoked while a retry is already in flight issues no
    // duplicate request: the screen retries with
    // fetchNextPage({cancelRefetch: false}), which reuses the
    // in-flight fetch instead of cancelling and restarting it.
    await act(async () => {
      mockListViewProps?.onLoadMoreRetry?.();
      await flushQueryClient(client);
    });
    expect(mockList).toHaveBeenCalledTimes(3);

    // Once the held retry resolves, the page is loaded and the
    // load-more error clears from the view's props.
    await act(async () => {
      resolveHeldRetry([
        makeRecipeDetail({id: 'recipe-20', title: 'Recipe 20'}),
      ]);
      await flushQueryClient(client);
    });
    await waitFor(() => {
      expect(mockListViewProps?.loadMoreErrorMessage).toBeNull();
    });
  });

  test('offers no delete action on list rows — deleting lives on the recipe detail screen', async () => {
    mockList.mockResolvedValue([makeRecipeDetail({title: 'Soup'})]);
    const {findByLabelText, queryByText} = await renderWithProviders(
      <RecipesScreen />,
    );
    expect(await findByLabelText('Soup')).toBeTruthy();
    // @spudly/ui 1.8.0 removed the list row's Delete action and the
    // `onRecipeDelete` prop; the screen no longer wires any delete
    // mutation to the list.
    expect(queryByText('Delete')).toBeNull();
    expect(mockDelete).not.toHaveBeenCalled();
  });
});

/**
 * The unified browse (#412): the screen drives three infinite queries — own,
 * shared-with-me, and public discovery — from the one filter state, and the
 * view renders them as the own section (created rows first, then shared rows)
 * above the discovery section.
 */
describe('RecipesScreen unified browse (#412)', () => {
  beforeEach(() => {
    mockListViewProps = null;
    mockList.mockResolvedValue([]);
    mockListSharedWithMe.mockResolvedValue([]);
    mockListPublic.mockResolvedValue([]);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  test('renders shared recipes after created rows, badged, with no log-cook control on shared rows', async () => {
    mockList.mockResolvedValue([
      makeRecipeDetail({id: 'own-1', title: 'Pasta Night'}),
    ]);
    mockListSharedWithMe.mockResolvedValue([
      makeRecipeDetail({
        id: 'shared-1',
        slug: 'shared-soup',
        title: 'Shared Soup',
        userId: 'other-user',
      }),
    ]);
    const {container, findByLabelText, getByLabelText, queryByLabelText} =
      await renderWithProviders(<RecipesScreen />);

    expect(await findByLabelText('Pasta Night')).toBeTruthy();
    expect(await findByLabelText('Shared Soup')).toBeTruthy();
    // On native the badge folds into the row's composite accessible
    // label ("title, subtitle, Shared"); there is no standalone
    // badge text node to find.
    expect(getByLabelText(/, Shared$/)).toBeTruthy();
    // Created rows keep their log-cook control; shared rows render
    // none at all (canLogCook: false — cook logs are owner-only).
    expect(queryByLabelText('Log a cook of Pasta Night')).toBeTruthy();
    expect(queryByLabelText('Log a cook of Shared Soup')).toBeNull();
    // Order: the created row renders before the shared row —
    // compare the rows' accessible labels in tree order.
    const labels = container
      .queryAll(node => typeof node.props?.accessibilityLabel === 'string')
      .map(node => node.props.accessibilityLabel as string);
    const pastaIndex = labels.findIndex(label =>
      label.startsWith('Pasta Night'),
    );
    const sharedIndex = labels.findIndex(label =>
      label.startsWith('Shared Soup'),
    );
    expect(pastaIndex).toBeGreaterThanOrEqual(0);
    expect(sharedIndex).toBeGreaterThan(pastaIndex);
    // The screen passes both collections to the view separately.
    expect(mockListViewProps?.sharedRecipes).toHaveLength(1);
  });

  test('renders the discovery section', async () => {
    mockListPublic.mockResolvedValue([
      makePublicRecipeDiscoveryItem({
        id: 'public-1',
        slug: 'public-pie',
        title: 'Public Pie',
      }),
    ]);
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);

    // Photo-forward tiles (#794 T4): the discovery card's accessible
    // name is its title alone — no author byline rides along.
    expect(await findByLabelText(/^Public Pie/)).toBeTruthy();
    expect(mockListViewProps?.discoveryRecipes).toHaveLength(1);
    expect(mockListViewProps?.discoveryErrorMessage).toBeNull();
  });

  test('a discovery first-page failure shows the discovery error, not an empty section', async () => {
    mockListPublic.mockRejectedValue(new Error('Discovery failed'));
    const {findByText} = await renderWithProviders(<RecipesScreen />);

    expect(await findByText(DISCOVER_ERROR_MESSAGE)).toBeTruthy();
    await waitFor(() => {
      expect(mockListViewProps?.discoveryErrorMessage).toBe(
        DISCOVER_ERROR_MESSAGE,
      );
    });
    // The own section is unaffected by the discovery failure.
    expect(mockListViewProps?.ownErrorMessage).toBeNull();
  });

  test('one search state drives all three queries', async () => {
    await renderWithProviders(<RecipesScreen />);
    await waitFor(() => {
      expect(mockListViewProps?.onSearchChange).toBeDefined();
    });
    // Drive the one search state through the view's onSearchChange
    // pair (#806: no page search field remains to type into).
    await act(async () => {
      mockListViewProps?.onSearchChange?.('Soup');
    });

    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith(
        expect.objectContaining({search: 'Soup'}),
      );
    });
    await waitFor(() => {
      expect(mockListSharedWithMe).toHaveBeenCalledWith(
        expect.objectContaining({search: 'Soup'}),
      );
    });
    await waitFor(() => {
      expect(mockListPublic).toHaveBeenCalledWith(
        expect.objectContaining({search: 'Soup'}),
      );
    });
  });

  test('end-reached paginates each query independently', async () => {
    const ownFirstPage = Array.from({length: RECIPE_LIST_PAGE_SIZE}, (_, i) =>
      makeRecipeDetail({id: `own-${i}`, title: `Own ${i}`}),
    );
    const sharedFirstPage = Array.from(
      {length: RECIPE_LIST_PAGE_SIZE},
      (_, i) =>
        makeRecipeDetail({
          id: `shared-${i}`,
          title: `Shared ${i}`,
          userId: 'other-user',
        }),
    );
    const discoveryFirstPage = Array.from(
      {length: RECIPE_LIST_PAGE_SIZE},
      (_, i) =>
        makePublicRecipeDiscoveryItem({
          id: `public-${i}`,
          slug: `public-${i}`,
          title: `Public ${i}`,
        }),
    );
    mockList.mockImplementation(async (params?: {offset?: number}) =>
      params?.offset === 0 ? ownFirstPage : [],
    );
    mockListSharedWithMe.mockImplementation(
      async (params?: {offset?: number}) =>
        params?.offset === 0 ? sharedFirstPage : [],
    );
    mockListPublic.mockImplementation(async (params?: {offset?: number}) =>
      params?.offset === 0 ? discoveryFirstPage : [],
    );
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
    );
    await findByLabelText('Own 0');

    await triggerEndReached(findList(container));

    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith(
        expect.objectContaining({offset: RECIPE_LIST_PAGE_SIZE}),
      );
    });
    await waitFor(() => {
      expect(mockListSharedWithMe).toHaveBeenCalledWith(
        expect.objectContaining({offset: RECIPE_LIST_PAGE_SIZE}),
      );
    });
    await waitFor(() => {
      expect(mockListPublic).toHaveBeenCalledWith(
        expect.objectContaining({offset: RECIPE_LIST_PAGE_SIZE}),
      );
    });
  });

  test('a shared first-page failure with no own rows shows the own-section error', async () => {
    mockListSharedWithMe.mockRejectedValue(new Error('Shared failed'));
    await renderWithProviders(<RecipesScreen />);

    await waitFor(() => {
      expect(mockListViewProps?.ownErrorMessage).toBe(
        "Couldn't load your recipes.",
      );
    });
    expect(mockListViewProps?.loadMoreErrorMessage).toBeNull();
  });

  test('a shared first-page failure shows the own-section error from the en-XA Lingui catalog (#465)', async () => {
    mockListSharedWithMe.mockRejectedValue(new Error('Shared failed'));
    await renderWithProviders(<RecipesScreen />, {locale: 'en-XA'});

    await waitFor(() => {
      expect(mockListViewProps?.ownErrorMessage).toBe(
        "Couldn't load your recipes.~",
      );
    });
  });

  test('a shared-only failure with own rows present shows the load-more error', async () => {
    mockList.mockResolvedValue([
      makeRecipeDetail({id: 'own-1', title: 'Pasta Night'}),
    ]);
    mockListSharedWithMe.mockRejectedValue(new Error('Shared failed'));
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);
    await findByLabelText('Pasta Night');

    await waitFor(() => {
      expect(mockListViewProps?.loadMoreErrorMessage).toBe(
        "Couldn't load more recipes.",
      );
    });
    expect(mockListViewProps?.ownErrorMessage).toBeNull();
  });

  test('a shared next-page failure latches, and the manual retry refetches that page', async () => {
    const sharedFirstPage = Array.from(
      {length: RECIPE_LIST_PAGE_SIZE},
      (_, i) =>
        makeRecipeDetail({
          id: `shared-${i}`,
          title: `Shared ${i}`,
          userId: 'other-user',
        }),
    );
    let failNextPage = true;
    mockListSharedWithMe.mockImplementation(
      async (params?: {offset?: number}) => {
        if (params?.offset === 0) {
          return sharedFirstPage;
        }
        if (failNextPage) {
          throw new Error('Shared next page failed');
        }
        return [
          makeRecipeDetail({
            id: 'shared-20',
            title: 'Shared 20',
            userId: 'other-user',
          }),
        ];
      },
    );
    const client = makeQueryClient();
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
      client,
    );
    await findByLabelText('Shared 0');
    const list = findList(container);

    // The next shared page fails and the error latches.
    await triggerEndReached(list);
    await waitFor(() => {
      expect(mockListSharedWithMe).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(mockListViewProps?.loadMoreErrorMessage).toBe(
        "Couldn't load more recipes.",
      );
    });

    // Further end-reached signals must not cycle automatic retries
    // for the latched shared query.
    await triggerEndReached(list);
    await act(async () => {
      await flushQueryClient(client);
    });
    expect(mockListSharedWithMe).toHaveBeenCalledTimes(2);

    // The manual retry refetches the failed shared page (the screen
    // retries a latched next-page error through
    // fetchNextPage({cancelRefetch: false})) and the error clears.
    failNextPage = false;
    await act(async () => {
      mockListViewProps?.onLoadMoreRetry?.();
    });
    await waitFor(() => {
      expect(mockListSharedWithMe).toHaveBeenCalledTimes(3);
    });
    await waitFor(() => {
      expect(mockListViewProps?.loadMoreErrorMessage).toBeNull();
    });
  });

  test('the manual retry refetches a failed shared first page', async () => {
    let failFirstPage = true;
    mockListSharedWithMe.mockImplementation(async () => {
      if (failFirstPage) {
        throw new Error('Shared failed');
      }
      return [
        makeRecipeDetail({
          id: 'shared-1',
          slug: 'shared-soup',
          title: 'Shared Soup',
          userId: 'other-user',
        }),
      ];
    });
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);

    await waitFor(() => {
      expect(mockListViewProps?.ownErrorMessage).toBe(
        "Couldn't load your recipes.",
      );
    });
    const callsBeforeRetry = mockListSharedWithMe.mock.calls.length;

    // A first-page failure has no next page to fetch, so the retry
    // goes through the shared query's refetch.
    failFirstPage = false;
    await act(async () => {
      mockListViewProps?.onLoadMoreRetry?.();
    });
    await waitFor(() => {
      expect(mockListSharedWithMe.mock.calls.length).toBeGreaterThan(
        callsBeforeRetry,
      );
    });
    expect(await findByLabelText('Shared Soup')).toBeTruthy();
    await waitFor(() => {
      expect(mockListViewProps?.ownErrorMessage).toBeNull();
    });
  });

  test('the manual retry refetches a failed own first page', async () => {
    let failFirstPage = true;
    mockList.mockImplementation(async () => {
      if (failFirstPage) {
        throw new Error('Own failed');
      }
      return [makeRecipeDetail({id: 'own-1', title: 'Pasta Night'})];
    });
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);

    await waitFor(() => {
      expect(mockListViewProps?.ownErrorMessage).toBe(
        "Couldn't load your recipes.",
      );
    });
    const callsBeforeRetry = mockList.mock.calls.length;

    // A first-page failure has no next page to fetch, so the retry
    // goes through the own query's refetch (the shared query already
    // succeeded, so only the own list is re-requested).
    failFirstPage = false;
    await act(async () => {
      mockListViewProps?.onLoadMoreRetry?.();
    });
    await waitFor(() => {
      expect(mockList.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
    });
    expect(await findByLabelText('Pasta Night')).toBeTruthy();
    await waitFor(() => {
      expect(mockListViewProps?.ownErrorMessage).toBeNull();
    });
  });
});

/**
 * The signed-in ranked feed (#794 tranche 2): with a session and no
 * search/filter active, the discovery section runs on the
 * authenticated ranked feed instead of the public catalog — and the
 * sections paginate independently (design-system#559): the own
 * section's continuation is wired through `onOwnLoadMore`, gated on
 * the own section's state only, so a ranked-feed failure must not
 * silence own/shared pagination the way it did when every query was
 * wired through the discovery continuation alone.
 */
describe('RecipesScreen signed-in ranked feed (#794 tranche 2)', () => {
  const makeFeedItem = (
    overrides: Partial<
      ReturnType<typeof makePublicRecipeDiscoveryItem>
    > = {},
  ) => ({
    ...makePublicRecipeDiscoveryItem(overrides),
    authorId: 'chef-alex-user-id',
    discoveryScore: 3,
    fromFollowee: false,
    savedByFollowee: false,
  });

  beforeEach(() => {
    mockListViewProps = null;
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockList.mockResolvedValue([]);
    mockListSharedWithMe.mockResolvedValue([]);
    mockListPublic.mockResolvedValue([]);
    mockFeed.mockResolvedValue([]);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  afterEach(() => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
  });

  test('offers the swipe deck in the header for signed-in viewers (#794 tranche 5)', async () => {
    const navigate = jest.fn();
    const navigation = {
      navigate,
    } as unknown as Parameters<typeof RecipesScreen>[0]['navigation'];
    await renderWithRootHeaderCapture(<RecipesScreen navigation={navigation} />);

    const toggles = mockRootHeader?.header.toggles ?? [];
    expect(toggles).toHaveLength(1);
    expect(toggles[0]?.id).toBe('discovery-deck');
    expect(toggles[0]?.label).toBe('Swipe deck');

    await act(async () => {
      toggles[0]?.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('DiscoveryDeck');
  });

  test('renders discovery from the ranked feed, not the public catalog', async () => {
    mockFeed.mockResolvedValue([
      makeFeedItem({id: 'feed-1', slug: 'feed-pie', title: 'Feed Pie'}),
    ]);
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);

    expect(await findByLabelText(/^Feed Pie/)).toBeTruthy();
    expect(mockFeed).toHaveBeenCalledWith({
      limit: RECIPE_LIST_PAGE_SIZE,
      offset: 0,
    });
    expect(mockListPublic).not.toHaveBeenCalled();
    expect(mockListViewProps?.discoveryRecipes).toHaveLength(1);
    expect(mockListViewProps?.discoveryErrorMessage).toBeNull();
  });

  test('end-reached paginates the ranked feed by offset', async () => {
    const feedFirstPage = Array.from(
      {length: RECIPE_LIST_PAGE_SIZE},
      (_, index) =>
        makeFeedItem({
          id: `feed-${index}`,
          slug: `feed-${index}`,
          title: `Feed ${index}`,
        }),
    );
    mockFeed.mockImplementation(
      async (params?: {offset?: number}) =>
        params?.offset === 0
          ? feedFirstPage
          : [
              makeFeedItem({
                id: 'feed-20',
                slug: 'feed-20',
                title: 'Feed 20',
              }),
            ],
    );
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesScreen />,
    );
    await findByLabelText(/^Feed 0/);

    await triggerEndReached(findList(container));

    await waitFor(() => {
      expect(mockFeed).toHaveBeenCalledWith({
        limit: RECIPE_LIST_PAGE_SIZE,
        offset: RECIPE_LIST_PAGE_SIZE,
      });
    });
    // The second page's rows sit beyond the virtualized list's
    // rendered window in Jest, so the loaded page is asserted
    // through the props the screen passes its view.
    await waitFor(() => {
      expect(mockListViewProps?.discoveryRecipes).toHaveLength(21);
    });
  });

  test('own pagination continues while the ranked feed is in its first-page error state', async () => {
    // Regression (design-system#559 wiring): the DS page's discovery
    // pagination instance is gated off while the discovery error
    // shows, so own pagination can only fire through the own
    // instance's `onOwnLoadMore` continuation. With every query wired
    // through the discovery continuation (the tranche-2 regression),
    // this end-reached signal fetched nothing at all.
    mockFeed.mockRejectedValue(new Error('Feed failed'));
    const ownFirstPage = Array.from(
      {length: RECIPE_LIST_PAGE_SIZE},
      (_, index) =>
        makeRecipeDetail({id: `recipe-${index}`, title: `Recipe ${index}`}),
    );
    mockList.mockImplementation(async (params?: {offset?: number}) =>
      params?.offset === 0
        ? ownFirstPage
        : [makeRecipeDetail({id: 'recipe-20', title: 'Recipe 20'})],
    );
    const {findByLabelText, container} =
      await renderWithProviders(<RecipesScreen />);
    await findByLabelText('Recipe 0');
    // The discovery error row sits after the full page of own rows,
    // beyond the virtualized list's rendered window in Jest, so the
    // error state is asserted through the props the screen passes
    // its view (the row's own rendering is pinned in
    // RecipesListView's tests, where the row is in window).
    await waitFor(() => {
      expect(mockListViewProps?.discoveryErrorMessage).toBe(
        DISCOVER_ERROR_MESSAGE,
      );
    });

    await triggerEndReached(findList(container));

    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith({
        limit: RECIPE_LIST_PAGE_SIZE,
        offset: RECIPE_LIST_PAGE_SIZE,
        sort: 'newest',
        sortDir: 'desc',
      });
    });
  });
});

describe('RecipesScreen browse modes (#794 tranche 3)', () => {
  beforeEach(() => {
    mockListViewProps = null;
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockList.mockResolvedValue([
      makeRecipeDetail({id: 'r-pasta', title: 'Pasta'}),
    ]);
    mockListSharedWithMe.mockResolvedValue([]);
    mockListPublic.mockResolvedValue([]);
    mockFeed.mockResolvedValue([]);
    mockListIngredientNames.mockResolvedValue(['Chicken', 'Rice']);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  afterEach(() => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
  });

  test('A–Z applies the title sort and leaving it restores the default sort', async () => {
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);
    await findByLabelText('Pasta');
    expect(mockListViewProps?.browseMode).toBe('all');

    await act(async () => {
      mockListViewProps?.onBrowseModeChange?.('a-z');
    });
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith(
        expect.objectContaining({sort: 'title', sortDir: 'asc'}),
      );
    });
    expect(mockListViewProps?.browseMode).toBe('a-z');

    await act(async () => {
      mockListViewProps?.onBrowseModeChange?.('all');
    });
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith(
        expect.objectContaining({sort: 'newest', sortDir: 'desc'}),
      );
    });
    expect(mockListViewProps?.browseMode).toBe('all');
  });

  test('By ingredient picker searches names, applies the filter on select, and clears it on remove', async () => {
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);
    await findByLabelText('Pasta');

    await act(async () => {
      mockListViewProps?.onBrowseModeChange?.('ingredient');
    });
    await waitFor(() => {
      expect(mockListIngredientNames).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(mockListViewProps?.ingredientPicker?.options).toEqual([
        {id: 'Chicken', label: 'Chicken'},
        {id: 'Rice', label: 'Rice'},
      ]);
    });
    expect(mockListViewProps?.ingredientPicker?.searchError).toBeNull();

    await act(async () => {
      mockListViewProps?.ingredientPicker?.onSearchTextChange('chick');
    });
    await waitFor(() => {
      expect(mockListViewProps?.ingredientPicker?.options).toEqual([
        {id: 'Chicken', label: 'Chicken'},
      ]);
    });

    await act(async () => {
      mockListViewProps?.ingredientPicker?.onSelectItem('Chicken');
    });
    await waitFor(() => {
      expect(mockList).toHaveBeenCalledWith(
        expect.objectContaining({ingredient: 'Chicken'}),
      );
    });
    await waitFor(() => {
      expect(mockListViewProps?.ingredientPicker?.selectedItem).toEqual({
        id: 'Chicken',
        label: 'Chicken',
      });
    });
    // The selected name is excluded from the picker's options.
    expect(mockListViewProps?.ingredientPicker?.options).toEqual([
      {id: 'Rice', label: 'Rice'},
    ]);

    await act(async () => {
      mockListViewProps?.ingredientPicker?.onRemoveSelectedItem('Chicken');
    });
    await waitFor(() => {
      expect(mockListViewProps?.ingredientPicker?.selectedItem).toBeNull();
    });
  });

  test('By ingredient picker surfaces an error when the names endpoint fails', async () => {
    mockListIngredientNames.mockRejectedValue(new Error('names failed'));
    const {findByLabelText} = await renderWithProviders(<RecipesScreen />);
    await findByLabelText('Pasta');

    await act(async () => {
      mockListViewProps?.onBrowseModeChange?.('ingredient');
    });
    await waitFor(() => {
      expect(mockListViewProps?.ingredientPicker?.searchError).toBe(
        "Couldn't load ingredients.",
      );
    });
    expect(mockListViewProps?.ingredientPicker?.options).toEqual([]);
  });
});
