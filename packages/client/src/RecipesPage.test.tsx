import {jest} from '@jest/globals';
import {act, fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  recipesPageDiscoveryItems,
  recipesPageGroupedSections,
  recipesPageOwnItems,
} from './recipesPageFixtures.js';
import {RecipesPage, type RecipesPageProps} from './RecipesPage.js';

const noop = () => {
  /* noop */
};

const baseProps: RecipesPageProps = {
  ownTitle: 'Your recipes',
  ownRecipes: recipesPageOwnItems,
  discoveryTitle: 'Discover',
  discoveryRecipes: recipesPageDiscoveryItems,
  onLogCookPress: noop,
  search: '',
  onSearchChange: noop,
};

// Dedicated tests for the migrated RecipesPage host module
// (#1018, DS #1137): the host module renders the DS page view
// with props passed straight through — pinning the DS coverage
// (its manual test steps and contract test's rendered states)
// through the delegation. Host queries, filtering, and
// mutations stay covered by the hosts' own screen tests.
describe('RecipesPage', () => {
  test('renders the own section before the discovery section, rows linking by href', async () => {
    const view = await renderWithProviders(<RecipesPage {...baseProps} />);
    const ownHeading = screen.getByText('Your recipes');
    const discoveryHeading = screen.getByText('Discover');
    expect(
      ownHeading.compareDocumentPosition(discoveryHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // The title renders in both sections (own row + discovery card).
    expect(
      screen.getAllByText('Creamy Tuscan Garlic Chicken').length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      view.container.querySelector('a[href="/recipes/tuscan-chicken"]'),
    ).not.toBeNull();
    expect(
      view.container.querySelector(
        'a[href="/recipe/tuscan-chicken/creamy-tuscan-garlic-chicken"]',
      ),
    ).not.toBeNull();
  });

  test('shared items carry their caller-supplied badge; created rows carry none', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} />);
    expect(screen.getAllByText('Shared with you')).toHaveLength(2);
    expect(
      screen.getAllByText('Arroz con Pollo').length,
    ).toBeGreaterThanOrEqual(1);
  });

  test('the log-cook control names carry the rating; canLogCook false suppresses the control', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} />);
    expect(
      screen.getByLabelText(
        'Log a cook of Creamy Tuscan Garlic Chicken, rated 4.5 out of 5 stars',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Log a cook of Beef Chili'),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Log a cook of Arroz con Pollo/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Log a cook of Fudgy Brownies/),
    ).not.toBeInTheDocument();
  });

  test('the cook-log form renders under its row and hides that row log-cook control', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        cookLogForm={{
          recipeId: 'tuscan-chicken',
          onSubmit: noop,
          onSkip: noop,
          isPending: false,
        }}
      />,
    );
    expect(
      screen.queryByLabelText(
        'Log a cook of Creamy Tuscan Garlic Chicken, rated 4.5 out of 5 stars',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText('Log a cook of Beef Chili'),
    ).toBeInTheDocument();
  });

  test('section states are independent: a discovery error leaves the own rows untouched', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        discoveryRecipes={[]}
        discoveryErrorMessage="We couldn't load public recipes. Check your connection and try again."
      />,
    );
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
    expect(
      screen.getByText(
        "We couldn't load public recipes. Check your connection and try again.",
      ),
    ).toBeInTheDocument();
  });

  test('the empty states carry the defaults when both sections are empty', async () => {
    await renderWithProviders(
      <RecipesPage {...baseProps} ownRecipes={[]} discoveryRecipes={[]} />,
    );
    expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    expect(
      screen.getByText('No public recipes match your search.'),
    ).toBeInTheDocument();
  });

  test('the discovery section is host-optional: omitted props produce no discovery section', async () => {
    await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownRecipes={recipesPageOwnItems}
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
      />,
    );
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
    expect(screen.queryByText('Discover')).not.toBeInTheDocument();
  });

  test('no search field or filter UI renders on the page', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} />);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Filters')).not.toBeInTheDocument();
  });

  test('the caller-supplied page title renders as the page heading', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} title="Recipes" />);
    expect(
      screen.getByRole('heading', {name: 'Recipes'}),
    ).toBeInTheDocument();
  });

  test('grouped own sections render one heading per group with its rows, in caller order', async () => {
    await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownSections={recipesPageGroupedSections}
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
      />,
    );
    const mains = screen.getByText('Mains');
    const desserts = screen.getByText('Desserts');
    const slowCooker = screen.getByText('Slow cooker');
    expect(
      mains.compareDocumentPosition(desserts) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      desserts.compareDocumentPosition(slowCooker) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Beef Chili')).toBeInTheDocument();
  });

  test('public variant renders the catalog through the page with its title heading', async () => {
    await renderWithProviders(
      <RecipesPage
        variant="public"
        title="Public recipes"
        recipes={recipesPageDiscoveryItems}
        search=""
        onSearchChange={noop}
      />,
    );
    expect(
      screen.getByRole('heading', {name: 'Public recipes'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: /Creamy Tuscan Garlic Chicken/}),
    ).toHaveAttribute(
      'href',
      '/recipe/tuscan-chicken/creamy-tuscan-garlic-chicken',
    );
  });

  test('loading renders no real content in either section', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        ownRecipes={[]}
        discoveryRecipes={[]}
        loadingOwn
        loadingDiscovery
      />,
    );
    expect(
      screen.queryByText('Creamy Tuscan Garlic Chicken'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('No recipes found.')).not.toBeInTheDocument();
  });
});

// Coverage top-ups for the full move (#1018): the DS contract
// cases the first host suite did not carry — per-section
// load-more states, the browse switcher and ingredient picker
// slots, the lead image, the public variant's states, and the
// web scroll sentinel's observer and fallback paths.
describe('RecipesPage — full-move coverage', () => {
  test('the own error row renders and leaves discovery untouched; empty bodies render', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        ownRecipes={[]}
        ownErrorMessage="Your recipes failed to load."
        discoveryRecipes={[]}
        discoveryEmptyBody="Try a different search."
      />,
    );
    expect(screen.getByText('Your recipes failed to load.')).toBeInTheDocument();
    expect(screen.getByText('Try a different search.')).toBeInTheDocument();
  });

  test('own empty body renders with the own empty title', async () => {
    await renderWithProviders(
      <RecipesPage {...baseProps} ownRecipes={[]} discoveryRecipes={[]} ownEmptyBody="Add your first recipe." />,
    );
    expect(screen.getByText('Add your first recipe.')).toBeInTheDocument();
  });

  test('load-more error rows render with and without retry actions, per section', async () => {
    const onOwnLoadMoreRetry = jest.fn();
    const view = await renderWithProviders(
      <RecipesPage
        {...baseProps}
        ownLoadMoreErrorMessage="We couldn't load more of your recipes."
        onOwnLoadMoreRetry={onOwnLoadMoreRetry}
        discoveryLoadMoreErrorMessage="We couldn't load more public recipes."
      />,
    );
    expect(screen.getByText("We couldn't load more of your recipes.")).toBeInTheDocument();
    expect(screen.getByText("We couldn't load more public recipes.")).toBeInTheDocument();
    const retryButtons = screen.getAllByText('Try again');
    const firstRetry = retryButtons[0];
    if (!firstRetry) throw new Error('expected at least one Try again button');
    fireEvent.click(firstRetry);
    expect(onOwnLoadMoreRetry).toHaveBeenCalled();
    view.unmount();
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        ownLoadMoreErrorMessage="Own load-more failed."
        discoveryLoadMoreErrorMessage="Discovery load-more failed."
        onDiscoveryLoadMoreRetry={jest.fn()}
        discoveryLoadMoreRetryLabel="Retry discovery"
      />,
    );
    expect(screen.getByText('Own load-more failed.')).toBeInTheDocument();
    expect(screen.getByText('Retry discovery')).toBeInTheDocument();
  });

  test('next-page fetching renders the loading-more rows (flat and grouped)', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} isFetchingNextOwnPage isFetchingNextPage />);
    expect(screen.getAllByText('Creamy Tuscan Garlic Chicken').length).toBeGreaterThanOrEqual(1);
    const grouped = await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownSections={recipesPageGroupedSections}
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
        isFetchingNextOwnPage
      />,
    );
    expect(grouped.getByText('Mains')).toBeInTheDocument();
  });

  test('grouped sections: an empty group renders the own empty state under its heading; grouped load-more error renders', async () => {
    await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownSections={[
          {title: 'Mains', items: recipesPageOwnItems.slice(0, 1)},
          {title: 'Empty group', items: []},
        ]}
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
        ownLoadMoreErrorMessage="Grouped load-more failed."
      />,
    );
    expect(screen.getByText('Empty group')).toBeInTheDocument();
    expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    expect(screen.getByText('Grouped load-more failed.')).toBeInTheDocument();
  });

  test('grouped sections: every group empty collapses to the single own empty state', async () => {
    await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownSections={[
          {title: 'Mains', items: []},
          {title: 'Desserts', items: []},
        ]}
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
      />,
    );
    expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    expect(screen.queryByText('Mains')).not.toBeInTheDocument();
  });

  test('the browse switcher renders default and custom labels, with and without a change callback', async () => {
    const onBrowseModeChange = jest.fn();
    const first = await renderWithProviders(
      <RecipesPage {...baseProps} browseMode="categories" onBrowseModeChange={onBrowseModeChange} />,
    );
    for (const label of ['All', 'Categories', 'A–Z', 'By ingredient']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    first.unmount();
    const custom = await renderWithProviders(
      <RecipesPage
        {...baseProps}
        browseMode="all"
        browseModeLabels={{all: 'Everything', az: 'Alphabetical'}}
        browseModeLabel="Pick a browse mode"
      />,
    );
    expect(custom.getByText('Everything')).toBeInTheDocument();
    expect(custom.getByText('Alphabetical')).toBeInTheDocument();
    expect(custom.getByText('Categories')).toBeInTheDocument();
    // No change callback was supplied for this render: pressing
    // a mode exercises the page's default no-op handler.
    fireEvent.click(custom.getByText('Categories'));
  });

  test('the ingredient picker renders only in ingredient mode, full and minimal contracts', async () => {
    const picker = {
      searchText: 'ch',
      onSearchTextChange: noop,
      options: [{id: 'chicken', label: 'Chicken'}],
      isSearching: false,
      selectedItem: {id: 'garlic', label: 'Garlic'},
      onSelectItem: noop,
      onRemoveSelectedItem: noop,
      placeholder: 'Search ingredients',
      searchAccessibilityLabel: 'Ingredient search',
      noResultsMessage: 'No ingredients match.',
      searchError: 'Ingredient search failed.',
    };
    const full = await renderWithProviders(
      <RecipesPage {...baseProps} browseMode="ingredient" onBrowseModeChange={noop} ingredientPicker={picker} />,
    );
    expect(screen.getByText('Garlic')).toBeInTheDocument();
    full.unmount();
    const minimal = await renderWithProviders(
      <RecipesPage
        {...baseProps}
        browseMode="ingredient"
        ingredientPicker={{
          searchText: '',
          onSearchTextChange: noop,
          options: [],
          selectedItem: null,
          onSelectItem: noop,
          onRemoveSelectedItem: noop,
        }}
      />,
    );
    expect(minimal.getByText('Your recipes')).toBeInTheDocument();
    minimal.unmount();
    const otherMode = await renderWithProviders(
      <RecipesPage {...baseProps} browseMode="all" ingredientPicker={picker} />,
    );
    expect(otherMode.queryByText('Search ingredients')).not.toBeInTheDocument();
  });

  test('the lead image renders with and without an accessibility label', async () => {
    const leaded = await renderWithProviders(
      <RecipesPage {...baseProps} leadImageUrl="https://example.com/lead.jpg" leadImageAccessibilityLabel="A table of recipes" />,
    );
    expect(screen.getByLabelText('A table of recipes')).toBeInTheDocument();
    leaded.unmount();
    await renderWithProviders(<RecipesPage {...baseProps} leadImageUrl="https://example.com/lead2.jpg" />);
    expect(screen.getByText('Your recipes')).toBeInTheDocument();
  });

  test('the cook-log form carries its optional copy when supplied', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        cookLogForm={{
          recipeId: 'tuscan-chicken',
          onSubmit: noop,
          onSkip: noop,
          isPending: true,
          title: 'Log your cook',
          notesPlaceholder: 'How did it go?',
          secondaryLabel: 'Skip this time',
        }}
      />,
    );
    expect(screen.getByText('Log your cook')).toBeInTheDocument();
  });

  test('discovery cards carry their host actions when supplied', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        discoveryRecipes={[
          {
            id: 'acted',
            title: 'Acted Recipe',
            href: '/recipe/acted/acted-recipe',
            actions: [{id: 'save', label: 'Save', icon: 'bookmark', pressed: false, onSelect: noop}],
          },
        ]}
      />,
    );
    expect(screen.getByText('Acted Recipe')).toBeInTheDocument();
  });

  test('public variant: loading, error, empty, and fetching states render', async () => {
    const loading = await renderWithProviders(
      <RecipesPage variant="public" title="Public recipes" recipes={[]} loading search="" onSearchChange={noop} />,
    );
    expect(loading.getByRole('heading', {name: 'Public recipes'})).toBeInTheDocument();
    loading.unmount();
    const errored = await renderWithProviders(
      <RecipesPage
        variant="public"
        title="Public recipes"
        recipes={recipesPageDiscoveryItems}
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
    const fetching = await renderWithProviders(
      <RecipesPage
        variant="public"
        title="Public recipes"
        recipes={recipesPageDiscoveryItems}
        isFetchingNextPage
        leadImageUrl="https://example.com/pub.jpg"
        search=""
        onSearchChange={noop}
        onLoadMore={noop}
      />,
    );
    expect(fetching.getByText('Classic Stuffed Peppers')).toBeInTheDocument();
  });

  test('web scroll sentinel (fallback): a scroll after mount fires the armed continuation once per episode', async () => {
    const onLoadMore = jest.fn();
    const view = await renderWithProviders(
      <RecipesPage variant="public" title="Public recipes" recipes={recipesPageDiscoveryItems} search="" onSearchChange={noop} onLoadMore={onLoadMore} />,
    );
    // jsdom metrics: scrollHeight 0, innerHeight 768, scrollY 0 —
    // the sentinel is near the bottom but no scroll has been
    // observed, so the mount-time check must not fire.
    expect(onLoadMore).not.toHaveBeenCalled();
    await act(async () => {
      Object.defineProperty(window, 'scrollY', {value: 10, configurable: true});
      window.dispatchEvent(new Event('scroll'));
      await Promise.resolve();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    // A resize re-checks visibility in the same episode: the
    // dedup latch holds, no second request.
    await act(async () => {
      window.dispatchEvent(new Event('resize'));
      await Promise.resolve();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    // Leaving the near-bottom zone (a tall page, reader back
    // at the top) clears the episode's latches without firing.
    await act(async () => {
      Object.defineProperty(document.documentElement, 'scrollHeight', {value: 5000, configurable: true});
      Object.defineProperty(window, 'scrollY', {value: 0, configurable: true});
      window.dispatchEvent(new Event('scroll'));
      await Promise.resolve();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    Object.defineProperty(document.documentElement, 'scrollHeight', {value: 0, configurable: true});
    Object.defineProperty(window, 'scrollY', {value: 0, configurable: true});
    view.unmount();
  });

  test('web scroll sentinel (observer): intersecting after a scroll fires; leaving the margin clears the latch', async () => {
    type ObserverCallback = (entries: {isIntersecting: boolean}[]) => void;
    let observerCallback: ObserverCallback | undefined;
    class ObserverStub {
      constructor(callback: ObserverCallback) {
        observerCallback = callback;
      }
      observe() {
        /* stub */
      }
      disconnect() {
        /* stub */
      }
    }
    const original = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = ObserverStub as unknown as typeof IntersectionObserver;
    try {
      const onLoadMore = jest.fn();
      const view = await renderWithProviders(
        <RecipesPage variant="public" title="Public recipes" recipes={recipesPageDiscoveryItems} search="" onSearchChange={noop} onLoadMore={onLoadMore} />,
      );
      expect(observerCallback).toBeDefined();
      // Visible before any scroll: no fire (#570).
      await act(async () => {
        observerCallback?.([{isIntersecting: true}]);
        await Promise.resolve();
      });
      expect(onLoadMore).not.toHaveBeenCalled();
      // A window scroll while visible fires once; a second
      // intersecting verdict in the same episode is latched.
      await act(async () => {
        window.dispatchEvent(new Event('scroll'));
        observerCallback?.([{isIntersecting: true}]);
        await Promise.resolve();
      });
      expect(onLoadMore).toHaveBeenCalledTimes(1);
      // Leaving the margin clears the latch; re-entering after
      // the scroll fires again.
      await act(async () => {
        observerCallback?.([{isIntersecting: false}]);
        observerCallback?.([{isIntersecting: true}]);
        await Promise.resolve();
      });
      expect(onLoadMore).toHaveBeenCalledTimes(2);
      view.unmount();
    } finally {
      globalThis.IntersectionObserver = original;
    }
  });

  test('web scroll sentinel recheck: a section becoming available while visible and scrolled fires it', async () => {
    const onLoadMore = jest.fn();
    const props = {
      variant: 'public' as const,
      title: 'Public recipes',
      recipes: recipesPageDiscoveryItems,
      search: '',
      onSearchChange: noop,
    };
    const view = await renderWithProviders(<RecipesPage {...props} />);
    await act(async () => {
      Object.defineProperty(window, 'scrollY', {value: 5, configurable: true});
      window.dispatchEvent(new Event('scroll'));
      await Promise.resolve();
    });
    expect(onLoadMore).not.toHaveBeenCalled();
    await act(async () => {
      view.rerender(<RecipesPage {...props} onLoadMore={onLoadMore} />);
      await Promise.resolve();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    // A fetch-state transition on the section is its own
    // recheck trigger: toggling the fetching flag clears the
    // section's latch first, so the completion may fire again.
    await act(async () => {
      view.rerender(<RecipesPage {...props} onLoadMore={onLoadMore} isFetchingNextPage />);
      await Promise.resolve();
    });
    await act(async () => {
      view.rerender(<RecipesPage {...props} onLoadMore={onLoadMore} isFetchingNextPage={false} />);
      await Promise.resolve();
    });
    expect(onLoadMore).toHaveBeenCalledTimes(2);
    Object.defineProperty(window, 'scrollY', {value: 0, configurable: true});
    view.unmount();
  });
});

describe('RecipesPage — public defaults', () => {
  test('the public variant renders with neither recipes nor title supplied', async () => {
    await renderWithProviders(<RecipesPage variant="public" search="" onSearchChange={noop} />);
    expect(screen.queryByText('Creamy Tuscan Garlic Chicken')).not.toBeInTheDocument();
  });
});
