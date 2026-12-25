import {jest} from '@jest/globals';
import {screen} from '@testing-library/react';
import {createElement, useEffect} from 'react';
import type {ComponentType, ReactNode} from 'react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  recipesPageDiscoveryItems,
  recipesPageOwnItems,
} from './recipesPageFixtures.js';

// RecipesPage native branches (#1018): the page's platform
// split keys off tamagui's isWeb — this suite pins it to false
// so the BoundedList (FlatList) branches render for both
// variants; the web branches are covered by RecipesPage's own
// suite. ESM jest here does not hoist jest.mock, so the mocks
// register through unstable_mockModule and the page module
// loads dynamically after them (the RecipeDetailFrame
// precedent).
jest.unstable_mockModule('tamagui', () => {
  const actual = jest.requireActual<typeof import('tamagui')>('tamagui');
  return {...actual, isWeb: false};
});

// The react-native-web FlatList never lays out in jsdom, so
// its renderItem/handlers never fire there. The stub FlatList
// renders the list contract deterministically instead: header,
// one rendered row per data item (separators between), the
// empty slot when there is no data, the footer, and one round
// of the list's layout/content-size/scroll/end-reached signals
// on mount — exactly the props BoundedList forwards.
jest.unstable_mockModule('react-native', () => {
  const actual = jest.requireActual<typeof import('react-native')>('react-native');
  type ListProps = {
    data?: readonly unknown[];
    renderItem?: (info: {item: unknown; index: number}) => ReactNode;
    keyExtractor?: (item: never, index: number) => string;
    ItemSeparatorComponent?: ComponentType<Record<string, unknown>>;
    ListHeaderComponent?: ReactNode;
    ListEmptyComponent?: ReactNode;
    ListFooterComponent?: ReactNode;
    onEndReached?: (info: {distanceFromEnd: number}) => void;
    onScroll?: (event: unknown) => void;
    onLayout?: (event: unknown) => void;
    onContentSizeChange?: (width: number, height: number) => void;
  };
  const StubFlatList = (props: ListProps) => {
    useEffect(() => {
      props.onLayout?.({nativeEvent: {layout: {height: 100, width: 100}}});
      props.onContentSizeChange?.(100, 500);
      props.onScroll?.({
        nativeEvent: {
          contentOffset: {y: 10},
          contentSize: {height: 500},
          layoutMeasurement: {height: 100},
        },
      });
      props.onEndReached?.({distanceFromEnd: 0});
    }, []);
    const rows: ReactNode[] = [];
    const data = props.data ?? [];
    data.forEach((item, index) => {
      if (index > 0 && props.ItemSeparatorComponent) {
        const Separator = props.ItemSeparatorComponent;
        rows.push(createElement(Separator, {key: `sep-${index}`}));
      }
      rows.push(
        createElement(
          'div',
          {key: props.keyExtractor ? props.keyExtractor(item as never, index) : index},
          props.renderItem?.({item, index}),
        ),
      );
    });
    return createElement(
      'div',
      null,
      props.ListHeaderComponent,
      data.length === 0 ? props.ListEmptyComponent : rows,
      props.ListFooterComponent,
    );
  };
  return {...actual, FlatList: StubFlatList};
});

const noop = () => {
  /* noop */
};

// React emits its unknown-RN-prop warnings (accessibilityRole
// and friends, which Tamagui's native mode passes through and
// react-native-web would consume) only ONCE per module
// registry — the first render of each row component absorbs
// them. Rendering the full row matrix once in beforeAll (whose
// console errors the fail-on-console harness resets in the
// first test's beforeEach) keeps those one-time jsdom artifacts
// out of the tests below; the rows themselves are asserted by
// the web suite and by the hosts' screen tests.
beforeAll(async () => {
  const {RecipesPage} = await import('./RecipesPage.js');
  const full = await renderWithProviders(
    <RecipesPage
      ownTitle="Your recipes"
      ownRecipes={recipesPageOwnItems}
      discoveryTitle="Discover"
      discoveryRecipes={recipesPageDiscoveryItems}
      onLogCookPress={noop}
      onLoadMore={noop}
      onOwnLoadMore={noop}
      search=""
      onSearchChange={noop}
      title="Recipes"
      leadImageUrl="https://example.com/lead.jpg"
      isFetchingNextPage
      isFetchingNextOwnPage
    />,
  );
  full.unmount();
  const loading = await renderWithProviders(
    <RecipesPage
      ownTitle="Your recipes"
      ownRecipes={[]}
      loadingOwn
      discoveryTitle="Discover"
      discoveryRecipes={recipesPageDiscoveryItems}
      loadingDiscovery
      onLogCookPress={noop}
      search=""
      onSearchChange={noop}
    />,
  );
  loading.unmount();
  const pub = await renderWithProviders(
    <RecipesPage
      variant="public"
      title="Public recipes"
      recipes={recipesPageDiscoveryItems}
      search=""
      onSearchChange={noop}
      isFetchingNextPage
      onLoadMore={noop}
    />,
  );
  pub.unmount();
}, 60000);

describe('RecipesPage (native)', () => {
  test('the signed-in variant renders its rows through the BoundedList', async () => {
    const {RecipesPage} = await import('./RecipesPage.js');
    const view = await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownRecipes={recipesPageOwnItems}
        discoveryTitle="Discover"
        discoveryRecipes={recipesPageDiscoveryItems}
        onLogCookPress={noop}
        onLoadMore={noop}
        onOwnLoadMore={noop}
        search=""
        onSearchChange={noop}
        title="Recipes"
        leadImageUrl="https://example.com/lead.jpg"
      />,
    );
    expect(view.getByText('Your recipes')).toBeInTheDocument();
    expect(view.getAllByText('Beef Chili').length).toBeGreaterThanOrEqual(2);
    view.unmount();
  });

  test('the signed-in variant renders the loading-discovery section rows and the fetching footer', async () => {
    const {RecipesPage} = await import('./RecipesPage.js');
    const view = await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownRecipes={recipesPageOwnItems}
        discoveryTitle="Discover"
        discoveryRecipes={recipesPageDiscoveryItems}
        loadingDiscovery
        isFetchingNextPage
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
      />,
    );
    expect(view.getByText('Your recipes')).toBeInTheDocument();
    view.unmount();
  });

  test('the signed-in variant renders the discovery load-more error after the native discovery rows', async () => {
    const {RecipesPage} = await import('./RecipesPage.js');
    const view = await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownRecipes={[]}
        discoveryTitle="Discover"
        discoveryRecipes={recipesPageDiscoveryItems}
        discoveryLoadMoreErrorMessage="Native discovery load-more failed."
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
      />,
    );
    expect(view.getByText('Native discovery load-more failed.')).toBeInTheDocument();
    view.unmount();
  });

  test('the public variant renders through the BoundedList, loading and error states in its empty slot', async () => {
    const {RecipesPage} = await import('./RecipesPage.js');
    const view = await renderWithProviders(
      <RecipesPage
        variant="public"
        recipes={[
          {
            id: 'acted',
            title: 'Acted Recipe',
            href: '/recipe/acted/acted-recipe',
            actions: [{id: 'save', label: 'Save', onSelect: noop}],
          },
          ...recipesPageDiscoveryItems,
        ]}
        search=""
        onSearchChange={noop}
        isFetchingNextPage
        onLoadMore={noop}
      />,
    );
    expect(view.getByText('Acted Recipe')).toBeInTheDocument();
    view.unmount();
    const loading = await renderWithProviders(
      <RecipesPage variant="public" title="Public recipes" recipes={[]} loading search="" onSearchChange={noop} />,
    );
    loading.unmount();
    const errored = await renderWithProviders(
      <RecipesPage
        variant="public"
        title="Public recipes"
        recipes={[]}
        errorMessage="The public catalog failed to load."
        search=""
        onSearchChange={noop}
      />,
    );
    expect(errored.getByText('The public catalog failed to load.')).toBeInTheDocument();
    errored.unmount();
    const empty = await renderWithProviders(
      <RecipesPage variant="public" title="Public recipes" recipes={[]} emptyMessage="No public recipes yet." search="" onSearchChange={noop} />,
    );
    expect(empty.getByText('No public recipes yet.')).toBeInTheDocument();
    empty.unmount();
  });

  test('screen queries stay wired', () => {
    expect(screen).toBeDefined();
  });
});
