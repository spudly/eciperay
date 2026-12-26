import {tokens} from '@spudly/ui/tokens/tokens';
import {act, fireEvent, waitFor} from '@testing-library/react-native';
import type {RecipeDetail} from '@eciperay/types';
import React from 'react';
import {Linking} from 'react-native';
import {
  DISCOVER_ERROR_MESSAGE,
  WEB_APP_BASE_URL,
  demoRecipeListFilters,
} from '@eciperay/client';

import {
  makeCookLog,
  makePublicRecipeDiscoveryItem,
  makeRecipeDetail,
} from '../../__tests__/fixtures/recipe';
import {makeQueryClient, renderWithProviders} from '../../__tests__/testUtils';
import {eciperay} from '../../lib/api';
import {recipeHref} from '../../lib/deepLinks';

import {RecipesListView} from './RecipesListView';

jest.mock('../../lib/api');

const mockCreateCookLog = eciperay.cookLogs.create as jest.Mock;

/**
 * Regression test for #162 (Android 1.25.0: this screen rendered one giant
 * empty box instead of the filter bar and recipe list).
 *
 * The on-device failure was a layout explosion in the design system's
 * SearchField (see spudly/design-system's glyph-line-height test): the filter
 * bar's first control stretched to the full screen height and the search input,
 * the select triggers, and every recipe card were absent from the device's view
 * hierarchy entirely. Jest renderers do not run Yoga layout, so this test
 * guards the render-tree half of the contract — every element the screen
 * promises must actually be present in the rendered host tree — while the
 * design-system source scan pins the style half.
 */
describe('makePublicRecipeDiscoveryItem fixture', () => {
  test('applies the defaults when called without overrides', () => {
    expect(makePublicRecipeDiscoveryItem()).toEqual({
      id: 'public-recipe-uuid-1',
      slug: 'public-test-recipe',
      title: 'Public Test Recipe',
      description: 'A public test recipe',
      servings: 4,
      prepTimeMin: 15,
      cookTimeMin: 30,
      totalTimeMin: null,
      imageUrl: null,
      visibility: 'public',
      authorDisplayName: 'Pat Public',
      updatedAt: '2024-01-01T00:00:00.000Z',
      tags: [],
      communityRating: null,
      satietyScore: null,
      nutritionStatus: null,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
    });
  });
});

describe('RecipesListView element presence (#162)', () => {
  const controls = demoRecipeListFilters();

  test('renders the first recipe card and no search input or Filters UI (#806)', async () => {
    const {getByLabelText, queryByPlaceholderText, queryByText} =
      await renderWithProviders(
        <RecipesListView
          {...controls}
          isLoading={false}
          recipes={[makeRecipeDetail({title: 'Pasta Night'})]}
          isFetchingNextPage={false}
          onLoadMore={jest.fn()}
        />,
      );

    // First recipe card: rows are links since @spudly/ui 1.15.0, so
    // the card is found by its accessible label (the recipe title).
    expect(getByLabelText('Pasta Night')).toBeTruthy();
    // Single-search contract (#806, DS #973): the DS page renders no
    // search field and no Filters chooser — filtering lives in the
    // search query's syntax (#611), and native has no header search,
    // so the view's search state currently has no field driving it.
    expect(queryByPlaceholderText('Search recipes…')).toBeNull();
    expect(queryByText('Filters')).toBeNull();
    expect(queryByText('Sort by')).toBeNull();
  });
});

/**
 * Regression test for #188 (Android: the Recipes screen did not scroll — the
 * filter form filled the viewport and the recipe list was unreachable).
 *
 * The on-device failure was geometry, not rendering: the FlatList had no flex
 * bound inside the fixed `list` shell, so it sized to its full content height,
 * overflowed the viewport, and never scrolled; the pinned filter form above it
 * left only a sliver in any case. Jest renderers do not run Yoga layout, so
 * this test pins the rendered contract the fix relies on — the list's scroll
 * view is bounded (flex: 1) and the list content renders inside it,
 * travelling with the list — while the #183 Phase 2 emulator tests are the
 * on-device check. The list's scroll view is the RCTScrollView carrying the
 * list content padding (spacing 4 / 8).
 */
describe('RecipesListView list scrollability (#188)', () => {
  const controls = demoRecipeListFilters();

  test('bounds the FlatList and renders the first card inside it', async () => {
    const {container} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[makeRecipeDetail({title: 'Pasta Night'})]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    const lists = container.queryAll(
      node =>
        node.type === 'RCTScrollView' &&
        node.props.contentContainerStyle?.paddingHorizontal ===
          tokens.spacing[4] &&
        node.props.contentContainerStyle?.paddingBottom === tokens.spacing[8],
    );
    expect(lists).toHaveLength(1);
    const list = lists[0];
    expect(list.props.style).toEqual(expect.objectContaining({flex: 1}));
    expect(list.props.keyboardShouldPersistTaps).toBe('handled');
    // The first card lives inside the list's own scroll view. There
    // is no filters header anymore (#806): no search input renders
    // inside the list.
    expect(
      list.queryAll(node => node.props.placeholder === 'Search recipes…'),
    ).toHaveLength(0);
    expect(
      list.queryAll(node => node.children.includes('Pasta Night')),
    ).not.toHaveLength(0);
  });

  test('keeps the list mounted while loading', async () => {
    const {container, queryByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading
        recipes={[]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    // One list, still mounted on the loading transition — a tree
    // swap there would remount the list mid-load (the screens'
    // queries keep no previous data, so a search-state change flips
    // isLoading).
    const lists = container.queryAll(
      node =>
        node.type === 'RCTScrollView' &&
        node.props.contentContainerStyle?.paddingHorizontal ===
          tokens.spacing[4] &&
        node.props.contentContainerStyle?.paddingBottom === tokens.spacing[8],
    );
    expect(lists).toHaveLength(1);
    expect(
      lists[0].queryAll(node => node.props.placeholder === 'Search recipes…'),
    ).toHaveLength(0);
    // The loading state is not the empty state.
    expect(queryByText('No recipes found.')).toBeNull();
  });
});

/**
 * Cook-log composition (#49, stage 2): the DS page owns the row's log-cook
 * control and hides it for a row whose accessory renders content; the view
 * holds the open set and renders the app's form through the accessory slot.
 * These tests pin the behavior the per-card state used to give this screen — a
 * form expands under the tapped row, its row's control hides while it is open,
 * one form is open at a time (DS 14's single cookLogForm).
 *
 * Row contract at @spudly/ui 1.8.0: there is no "Log cook" text button and no
 * Delete on list rows. A rated recipe's stars are the control (label "Log a
 * cook of {title}, rated {rating} out of 5 stars"); an unrated recipe gets a
 * single icon-only button (label "Log a cook of {title}"). The fixture recipes
 * are unrated unless a test says otherwise, so the labels below are the unrated
 * form.
 */
describe('RecipesListView cook-log accessory (#49 stage 2)', () => {
  const controls = demoRecipeListFilters();
  const pasta = makeRecipeDetail({id: 'pasta-id', title: 'Pasta Night'});
  const salad = makeRecipeDetail({id: 'salad-id', title: 'Salad Days'});

  const renderView = () =>
    renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta, salad]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

  beforeEach(() => {
    mockCreateCookLog.mockResolvedValue(makeCookLog());
  });

  test('opens the form under the tapped row and hides only that row’s log-cook control', async () => {
    const {getAllByText, getByLabelText, queryByLabelText, queryByText} =
      await renderView();

    // No Delete and no "Log cook" text on list rows at 1.8.0; each
    // unrated row's only log-cook affordance is its icon-only button.
    expect(queryByText('Delete')).toBeNull();
    expect(queryByText('Log cook')).toBeNull();
    expect(getByLabelText('Log a cook of Pasta Night')).toBeTruthy();
    expect(getByLabelText('Log a cook of Salad Days')).toBeTruthy();
    expect(queryByText('How did it go?')).toBeNull();

    await fireEvent.press(getByLabelText('Log a cook of Pasta Night'));

    expect(getAllByText('How did it go?')).toHaveLength(1);
    // The open row's control is hidden; the other row keeps its own.
    expect(queryByLabelText('Log a cook of Pasta Night')).toBeNull();
    expect(getByLabelText('Log a cook of Salad Days')).toBeTruthy();
  });

  test('a rated recipe logs a cook through its stars, and its subtitle carries no rating text', async () => {
    const rated = makeRecipeDetail({
      id: 'rated-id',
      title: 'Rated Stew',
      communityRating: {average: 4.5, count: 3, hasStaleRatings: false},
      satietyScore: 60,
    });
    const {getByLabelText, getByText, queryByLabelText} =
      await renderWithProviders(
        <RecipesListView
          {...controls}
          isLoading={false}
          recipes={[rated]}
          isFetchingNextPage={false}
          onLoadMore={jest.fn()}
        />,
      );

    // The rating is passed as the item's `rating`, so the page renders
    // the stars from it and the subtitle keeps only the satiety
    // segment — the rating text must not appear a second time.
    expect(getByLabelText(/Satiety 60/)).toBeTruthy();
    expect(queryByLabelText(/4\.5★/)).toBeNull();
    expect(
      getByLabelText('Log a cook of Rated Stew, rated 4.5 out of 5 stars'),
    ).toBeTruthy();

    await fireEvent.press(
      getByLabelText('Log a cook of Rated Stew, rated 4.5 out of 5 stars'),
    );
    expect(getByText('How did it go?')).toBeTruthy();
  });

  test('one form at a time — opening a second replaces the first (DS 14)', async () => {
    const {getAllByText, getByLabelText, queryByLabelText, queryByText} =
      await renderView();

    await fireEvent.press(getByLabelText('Log a cook of Pasta Night'));
    await fireEvent.press(getByLabelText('Log a cook of Salad Days'));

    // DS 14's cookLogForm data prop expands a single row: the second
    // opening replaced the first form, restoring the first row's
    // log-cook control.
    expect(getAllByText('How did it go?')).toHaveLength(1);
    expect(getByLabelText('Log a cook of Pasta Night')).toBeTruthy();
    expect(queryByLabelText('Log a cook of Salad Days')).toBeNull();
    expect(queryByText('Log cook')).toBeNull();

    // Cancelling the open form restores its row's control.
    await fireEvent.press(getAllByText('Skip')[0]);

    expect(queryByText('How did it go?')).toBeNull();
    expect(getByLabelText('Log a cook of Salad Days')).toBeTruthy();
  });

  test('saves the cook log through the slot form and closes it', async () => {
    const {getByLabelText, getByText, queryByText} = await renderView();

    await fireEvent.press(getByLabelText('Log a cook of Pasta Night'));
    await fireEvent.press(getByText('Save'));

    await waitFor(() => {
      expect(mockCreateCookLog).toHaveBeenCalledWith(
        pasta.id,
        pasta.versionId,
        {authorStarRating: null, notes: null},
      );
    });
    await waitFor(() => {
      expect(queryByText('How did it go?')).toBeNull();
    });
    expect(getByLabelText('Log a cook of Pasta Night')).toBeTruthy();
    expect(getByLabelText('Log a cook of Salad Days')).toBeTruthy();
  });

  test('a pending save cannot be cancelled away — the form stays open until the save settles', async () => {
    let resolveCreate: (cookLog: ReturnType<typeof makeCookLog>) => void = () =>
      undefined;
    mockCreateCookLog.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCreate = resolve;
        }),
    );
    const {getByLabelText, getByText, queryByText} = await renderView();

    await fireEvent.press(getByLabelText('Log a cook of Pasta Night'));
    await fireEvent.press(getByText('Save'));
    expect(mockCreateCookLog).toHaveBeenCalledTimes(1);

    // Cancel while the save is in flight must not unmount the form
    // and its mutation: the card kept the mutation mounted across a
    // cancel/reopen, so a pending save stayed unrepeatable. Here the
    // form simply stays open until the save settles.
    await fireEvent.press(getByText('Skip'));
    expect(queryByText('How did it go?')).toBeTruthy();
    expect(mockCreateCookLog).toHaveBeenCalledTimes(1);

    // When the save lands, the form closes as usual.
    await act(async () => {
      resolveCreate(makeCookLog());
    });
    await waitFor(() => {
      expect(queryByText('How did it go?')).toBeNull();
    });
    expect(getByLabelText('Log a cook of Pasta Night')).toBeTruthy();
    expect(getByLabelText('Log a cook of Salad Days')).toBeTruthy();
  });

  test('a recipe that leaves the list returns with its form closed', async () => {
    const view = (list: RecipeDetail[]) => (
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={list}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />
    );
    const {getByLabelText, queryByText, rerender} = await renderWithProviders(
      view([pasta, salad]),
    );

    await fireEvent.press(getByLabelText('Log a cook of Pasta Night'));
    expect(queryByText('How did it go?')).toBeTruthy();

    // Filter the recipe out, then bring it back. The card discarded
    // its open state when it unmounted, so the returning row is
    // closed — the lifted open set prunes ids whose rows are gone
    // instead of reopening a fresh empty form.
    await rerender(view([salad]));
    await rerender(view([pasta, salad]));

    expect(queryByText('How did it go?')).toBeNull();
    expect(getByLabelText('Log a cook of Pasta Night')).toBeTruthy();
    expect(getByLabelText('Log a cook of Salad Days')).toBeTruthy();
  });
});

/**
 * Load-more error row (@spudly/ui 6.x): the screen's latched next-page failure
 * crosses through the host's loadMoreErrorMessage / onLoadMoreRetry props and
 * renders as the page's own-section error row after the own rows — the surface
 * the DS Alert under the list provided until 6.x. The row and its retry press
 * are pinned here, with a short list, because at the screen level the row sits
 * beyond the virtualized list's rendered window in Jest.
 */
describe('RecipesListView load-more error row', () => {
  const controls = demoRecipeListFilters();

  test('renders the load-more error and fires the retry', async () => {
    const onLoadMoreRetry = jest.fn();
    const {getByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[makeRecipeDetail({title: 'Pasta Night'})]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
        loadMoreErrorMessage="Couldn't load more recipes."
        onLoadMoreRetry={onLoadMoreRetry}
      />,
    );

    expect(getByText("Couldn't load more recipes.")).toBeTruthy();
    await fireEvent.press(getByText('Try again'));
    expect(onLoadMoreRetry).toHaveBeenCalledTimes(1);
  });

  test('renders no error row without a load-more error', async () => {
    const {queryByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[makeRecipeDetail({title: 'Pasta Night'})]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    expect(queryByText("Couldn't load more recipes.")).toBeNull();
  });
});

/**
 * Unified browse sections (#412): the view appends the shared-with-me rows to
 * the own section after the created rows — "Shared" badge, public-permalink
 * destination, and no log-cook control (`canLogCook: false`, DS #543) — and
 * renders the discovery section from the public catalog items, with its own
 * first-page error state. This mapping moved here from the retired
 * SharedWithMeView.
 */
describe('RecipesListView unified sections (#412)', () => {
  const controls = demoRecipeListFilters();
  const pasta = makeRecipeDetail({id: 'pasta-id', title: 'Pasta Night'});
  const sharedSoup = makeRecipeDetail({
    id: 'shared-1',
    slug: 'shared-soup',
    title: 'Shared Soup',
    userId: 'other-user',
  });

  beforeEach(() => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders shared rows after created rows with the Shared badge and no log-cook control', async () => {
    const {container, getByLabelText, queryByLabelText} =
      await renderWithProviders(
        <RecipesListView
          {...controls}
          isLoading={false}
          recipes={[pasta]}
          sharedRecipes={[sharedSoup]}
          isFetchingNextPage={false}
          onLoadMore={jest.fn()}
        />,
      );

    expect(getByLabelText('Pasta Night')).toBeTruthy();
    expect(getByLabelText('Shared Soup')).toBeTruthy();
    // On native the badge is display-only: it folds into the row's
    // composite accessible label ("title, subtitle, Shared") rather
    // than rendering as a findable text node.
    expect(getByLabelText(/, Shared$/)).toBeTruthy();
    // The created row keeps its log-cook control; the shared row
    // renders none at all.
    expect(getByLabelText('Log a cook of Pasta Night')).toBeTruthy();
    expect(queryByLabelText('Log a cook of Shared Soup')).toBeNull();
    // Order: created rows come before shared rows in the own section
    // — compare the rows' accessible labels in tree order.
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
  });

  test('renders a family-shared row with the Family badge (#617)', async () => {
    const familySoup = makeRecipeDetail({
      id: 'family-1',
      slug: 'family-soup',
      title: 'Family Soup',
      userId: 'other-user',
      sharedVia: 'family',
    });
    const {getByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        sharedRecipes={[familySoup]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    expect(getByLabelText('Family Soup')).toBeTruthy();
    // The badge folds into the row's composite accessible label, as
    // with the Shared badge above.
    expect(getByLabelText(/, Family$/)).toBeTruthy();
  });

  test('merges saved recipes into the own section with the Saved badge (#794 tranche 2, decision 4b)', async () => {
    const {getByLabelText, queryByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        savedRecipes={[
          {
            userId: 'me',
            recipeId: 'saved-1',
            createdAt: '2024-01-01T00:00:00.000Z',
            slug: 'saved-soup',
            title: 'Saved Soup',
            description: 'A saved recipe',
            servings: 2,
            yieldText: null,
            prepTimeMin: 5,
            cookTimeMin: 15,
            totalTimeMin: null,
            imageUrl: null,
            visibility: 'public',
            authorDisplayName: 'Pat Public',
            updatedAt: '2024-01-01T00:00:00.000Z',
            tags: [],
            communityRating: null,
            satietyScore: null,
            nutritionStatus: null,
            calories: null,
            proteinG: null,
            carbsG: null,
            fatG: null,
            fiberG: null,
          },
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    expect(getByLabelText('Saved Soup')).toBeTruthy();
    // The Saved badge folds into the row's composite accessible
    // label, as with the Shared badge above; there is no distinct
    // Saved section.
    expect(getByLabelText(/, Saved$/)).toBeTruthy();
    expect(queryByLabelText('Log a cook of Saved Soup')).toBeNull();
  });

  test('merges a saved recipe with no author display name without a byline (#794 tranche 2)', async () => {
    // The author byline is omitted entirely when the author has no
    // display name (#498, mirrored in the saved-item mapping): the
    // row's subtitle is the discovery meta line alone.
    const {getByLabelText, container} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        savedRecipes={[
          {
            userId: 'me',
            recipeId: 'saved-anon-1',
            createdAt: '2024-01-01T00:00:00.000Z',
            slug: 'saved-anon-soup',
            title: 'Saved Anon Soup',
            description: 'A saved recipe',
            servings: 2,
            yieldText: null,
            prepTimeMin: 5,
            cookTimeMin: 15,
            totalTimeMin: null,
            imageUrl: null,
            visibility: 'public',
            authorDisplayName: null,
            updatedAt: '2024-01-01T00:00:00.000Z',
            tags: [],
            communityRating: null,
            satietyScore: null,
            nutritionStatus: null,
            calories: null,
            proteinG: null,
            carbsG: null,
            fatG: null,
            fiberG: null,
          },
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    expect(getByLabelText('Saved Anon Soup')).toBeTruthy();
    expect(getByLabelText(/, Saved$/)).toBeTruthy();
    const labels = container
      .queryAll(node => typeof node.props?.accessibilityLabel === 'string')
      .map(node => node.props.accessibilityLabel as string);
    const savedLabel = labels.find(label =>
      label.startsWith('Saved Anon Soup'),
    );
    expect(savedLabel).toBeDefined();
    expect(savedLabel).not.toContain('By ');
  });

  test('passes the screen-supplied discovery actions through to discovery cards (#794 tranche 2)', async () => {
    const onSelect = jest.fn();
    const {getByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        discoveryRecipes={[makePublicRecipeDiscoveryItem()]}
        discoveryActionsFor={() => [
          {id: 'save', label: 'Save', icon: 'bookmark', pressed: false, onSelect},
          {
            id: 'not-interested',
            label: 'Not interested',
            icon: 'thumbsDown',
            pressed: false,
            onSelect,
          },
          {
            id: 'show-less',
            label: 'Show less like this',
            icon: 'trash',
            pressed: false,
            onSelect,
          },
          {
            id: 'follow',
            label: 'Follow author',
            icon: 'profile',
            pressed: false,
            onSelect,
          },
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    // The DS card renders one toggle button per action, each named
    // by its action's label (#1205 toggle contract).
    expect(getByLabelText('Save')).toBeTruthy();
    expect(getByLabelText('Not interested')).toBeTruthy();
    expect(getByLabelText('Show less like this')).toBeTruthy();
    expect(getByLabelText('Follow author')).toBeTruthy();
  });

  // A created row's card is an href surface (#491): pressing it must
  // open the recipe's scheme deep link, which the navigation linking
  // config routes to RecipeDetail (see navigation/linking.test.ts).
  // Before #484's manifest + linking fix this press was swallowed on
  // Android and the tap did nothing.
  test('opens the recipe deep link when a created row is pressed', async () => {
    const {getByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    await fireEvent.press(getByLabelText('Pasta Night'));
    await waitFor(() => {
      expect(Linking.openURL).toHaveBeenCalledWith(recipeHref(pasta));
    });
  });

  test('opens the public permalink when a shared row is pressed', async () => {
    const {getByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        sharedRecipes={[sharedSoup]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    await fireEvent.press(getByLabelText('Shared Soup'));
    await waitFor(() => {
      expect(Linking.openURL).toHaveBeenCalledWith(
        `${WEB_APP_BASE_URL}/recipe/shared-1/shared-soup`,
      );
    });
  });

  test('renders discovery rows photo-forward with title only (#794 T4)', async () => {
    const {getByLabelText, getByText, queryByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        discoveryRecipes={[
          makePublicRecipeDiscoveryItem({
            id: 'public-1',
            slug: 'public-pie',
            title: 'Public Pie',
          }),
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    expect(getByText('Discover')).toBeTruthy();
    // Photo-forward tiles (#794 T4, Stephen's 2026-12-12 spec): the
    // title is the tile's only text — no author byline or meta line.
    expect(getByLabelText(/^Public Pie/)).toBeTruthy();
    expect(queryByText(/By Pat Public/)).toBeNull();
  });

  test('renders own title from the en-XA Lingui catalog (#465)', async () => {
    const {getByText, queryByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        discoveryRecipes={[
          makePublicRecipeDiscoveryItem({
            id: 'public-1',
            slug: 'public-pie',
            title: 'Public Pie',
          }),
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
      {locale: 'en-XA'},
    );

    expect(getByText('Your recipes~')).toBeTruthy();
    // Discovery tiles carry no byline in any locale (#794 T4).
    expect(queryByText(/By Pat Public/)).toBeNull();
  });

  test('omits the byline on discovery rows whose author has no display name (#498)', async () => {
    const {getByLabelText, queryByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        discoveryRecipes={[
          makePublicRecipeDiscoveryItem({
            id: 'public-1',
            slug: 'public-pie',
            title: 'Public Pie',
            authorDisplayName: null,
          }),
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    expect(getByLabelText(/^Public Pie/)).toBeTruthy();
    expect(queryByText(/Anonymous/)).toBeNull();
    expect(queryByText(/By /)).toBeNull();
  });

  test('renders the own-section loading row while fetching the next own page', async () => {
    const {container} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        isFetchingNextPage={false}
        isFetchingNextOwnPage
        onLoadMore={jest.fn()}
      />,
    );

    // @spudly/ui 10 renders the load-more row as skeleton cards marked
    // busy (DS #278 loading scope) — there is no labelled spinner.
    expect(
      container.queryAll(
        node =>
          (node.props.accessibilityState as {busy?: boolean} | undefined)
            ?.busy === true,
      ).length,
    ).toBeGreaterThan(0);
  });

  test('renders the discovery error state from the discovery error prop', async () => {
    const {getByLabelText, getByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[pasta]}
        discoveryRecipes={[]}
        discoveryErrorMessage={DISCOVER_ERROR_MESSAGE}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );

    expect(getByText(DISCOVER_ERROR_MESSAGE)).toBeTruthy();
    // The own section still renders its rows — a discovery failure
    // never hides it.
    expect(getByLabelText('Pasta Night')).toBeTruthy();
  });
});

// The #787 sort-wiring suite drove the page's Filters chooser to
// change sort / sort direction; @spudly/ui 16.2 removed the filter
// props and the chooser entirely (#806, DS #973 — sorting now lives
// in the search query's sort: qualifier), so that suite is retired
// with the UI it tested.

describe('RecipesListView remaining arms (#787 tranche C residuals)', () => {
  const controls = demoRecipeListFilters();

  beforeEach(() => {
    mockCreateCookLog.mockResolvedValue(makeCookLog());
  });

  test('a warned recipe row carries the warning indicator in its subtitle', async () => {
    const warned = makeRecipeDetail({
      id: 'warned-id',
      title: 'Warned Stew',
      instructions: [
        {
          id: 'ins-1',
          recipeVersionId: 'version-uuid-1',
          stepNumber: 1,
          kind: 'step',
          title: null,
          body: 'Mix dry ingredients',
          estimatedDurationMin: null,
          ingredientReferences: ['i-1'],
        },
        {
          id: 'ins-2',
          recipeVersionId: 'version-uuid-1',
          stepNumber: 2,
          kind: 'step',
          title: null,
          body: 'Bake at 350°F',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
      ],
    });
    const {findByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[warned]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );
    expect(await findByLabelText(/⚠/, {}, {timeout: 5000})).toBeTruthy();
  });

  test('a recipe with no warnings carries no warning indicator', async () => {
    const clean = makeRecipeDetail({
      id: 'clean-id',
      title: 'Clean Soup',
      instructions: [
        {
          id: 'ins-1',
          recipeVersionId: 'version-uuid-1',
          stepNumber: 1,
          kind: 'step',
          title: null,
          body: 'Fold gently and rest',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
      ],
    });
    const {findByLabelText, queryByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[clean]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
      />,
    );
    // The row's subtitle label carries no warning indicator.
    expect(
      await findByLabelText('Clean Soup, 4 servings · 30 min · Satiety —'),
    ).toBeTruthy();
    expect(queryByLabelText(/⚠/)).toBeNull();
  });

  test('a save landing after its form was replaced does not close the replacement', async () => {
    let resolveCreate: (cookLog: ReturnType<typeof makeCookLog>) => void =
      () => undefined;
    mockCreateCookLog.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCreate = resolve;
        }),
    );
    const pasta = makeRecipeDetail({id: 'pasta-id', title: 'Pasta Night'});
    const salad = makeRecipeDetail({id: 'salad-id', title: 'Salad Days'});
    const {getByLabelText, getByText, queryByText} =
      await renderWithProviders(
        <RecipesListView
          {...controls}
          isLoading={false}
          recipes={[pasta, salad]}
          isFetchingNextPage={false}
          onLoadMore={jest.fn()}
        />,
      );
    await fireEvent.press(getByLabelText('Log a cook of Pasta Night'));
    await fireEvent.press(getByText('Save'));
    expect(mockCreateCookLog).toHaveBeenCalledTimes(1);
    // Replace the form with the second row's before the save lands.
    await fireEvent.press(getByLabelText('Log a cook of Salad Days'));
    await act(async () => {
      resolveCreate(makeCookLog());
    });
    // The replacement form stays open; only invalidation ran.
    expect(queryByText('How did it go?')).toBeTruthy();
    expect(getByLabelText('Log a cook of Pasta Night')).toBeTruthy();
  });
});

/**
 * Section pagination wiring (design-system#559): the DS page runs
 * two pagination instances — the discovery instance drives
 * `onLoadMore`, gated on the discovery section's state, and the own
 * instance drives `onOwnLoadMore`, gated on the own section's state
 * only. The view must forward BOTH continuations: with only
 * `onLoadMore` forwarded (the #794 tranche-2 regression), a
 * discovery first-page error silences the discovery instance and
 * the own instance has no continuation, so own/shared next pages
 * never load.
 */
describe('RecipesListView section pagination (#559)', () => {
  const controls = demoRecipeListFilters();

  test('end-reached fires onOwnLoadMore while the discovery error state gates onLoadMore off', async () => {
    const onLoadMore = jest.fn();
    const onOwnLoadMore = jest.fn();
    const recipes = Array.from({length: 20}, (_, index) =>
      makeRecipeDetail({id: `own-${index}`, title: `Own ${index}`}),
    );
    const {findByLabelText, container} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={recipes}
        isFetchingNextPage={false}
        onLoadMore={onLoadMore}
        onOwnLoadMore={onOwnLoadMore}
        discoveryRecipes={[]}
        loadingDiscovery={false}
        discoveryErrorMessage={DISCOVER_ERROR_MESSAGE}
      />,
    );
    await findByLabelText('Own 0');

    const list = container.queryAll(
      node => typeof node.props?.onEndReached === 'function',
    )[0];
    await act(async () => {
      // Arm pagination with a real scroll first (DS #570), exactly
      // as a user reaching the end of the list would.
      list.props.onScroll?.({
        nativeEvent: {
          contentOffset: {x: 0, y: 120},
          contentSize: {width: 400, height: 2000},
          layoutMeasurement: {width: 400, height: 800},
        },
      });
      list.props.onEndReached?.();
    });

    expect(onOwnLoadMore).toHaveBeenCalled();
    expect(onLoadMore).not.toHaveBeenCalled();
  });
});

describe('RecipesListView browse modes (#794 tranche 3 host adoption)', () => {
  const controls = demoRecipeListFilters();
  const tag = (id: string, name: string) => ({
    id,
    userId: 'u',
    name,
    color: '',
    isPreset: false,
  });

  test('Categories renders grouped own sections under tag headings', async () => {
    const {findByText, findByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[
          makeRecipeDetail({
            id: 'r-pasta',
            title: 'Pasta',
            tags: [tag('t-dinner', 'Dinner')],
          }),
          makeRecipeDetail({id: 'r-soup', title: 'Soup'}),
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
        browseMode="categories"
        onBrowseModeChange={jest.fn()}
      />,
    );
    await findByText('Dinner');
    await findByText('Untagged');
    // Card rows are found by their accessible label (the recipe
    // title), not by text — the visible title text is marked
    // accessible={false} by the DS card (see the note at the top of
    // RecipesScreen.test.tsx).
    await findByLabelText('Pasta');
    await findByLabelText('Soup');
  });

  test('A–Z renders grouped own sections under letter headings', async () => {
    const {findByText, findByLabelText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[
          makeRecipeDetail({id: 'r-banana', title: 'Banana Bread'}),
          makeRecipeDetail({id: 'r-apple', title: 'Apple Pie'}),
        ]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
        browseMode="a-z"
        onBrowseModeChange={jest.fn()}
      />,
    );
    await findByText('A');
    await findByText('B');
    await findByLabelText('Apple Pie');
    await findByLabelText('Banana Bread');
  });

  test('switcher press without a host handler is a no-op', async () => {
    const {findByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[makeRecipeDetail({id: 'r-pasta', title: 'Pasta'})]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
        browseMode="all"
      />,
    );
    const azTab = await findByText('A–Z');
    await act(async () => {
      fireEvent.press(azTab);
    });
    // No handler was supplied, so nothing reports and nothing throws;
    // the view stays in the mode the host passed.
    await findByText('All');
  });

  test('switcher selections report client mode values (az → a-z)', async () => {
    const onBrowseModeChange = jest.fn();
    const {findByText} = await renderWithProviders(
      <RecipesListView
        {...controls}
        isLoading={false}
        recipes={[makeRecipeDetail({id: 'r-pasta', title: 'Pasta'})]}
        isFetchingNextPage={false}
        onLoadMore={jest.fn()}
        browseMode="all"
        onBrowseModeChange={onBrowseModeChange}
      />,
    );
    const azTab = await findByText('A–Z');
    await act(async () => {
      fireEvent.press(azTab);
    });
    expect(onBrowseModeChange).toHaveBeenCalledWith('a-z');
  });
});
