import React from 'react';
import {Alert, Linking} from 'react-native';
import {act, fireEvent, waitFor} from '@testing-library/react-native';
import {
  HOME_RECENT_RECIPE_COUNT,
  queryKeys,
  recordRecipeView,
} from '@eciperay/client';

import {
  makeCookLog,
  makeRecipeDetail,
} from '../__tests__/fixtures/recipe';
import {
  makeQueryClient,
  makeTabProps,
  renderWithProviders,
} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import {
  addHref,
  recipeHref,
  recipesHref,
  sharedWithMeHref,
} from '../lib/deepLinks';
import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage';
import type {RootTabParamList} from '../navigation/types';

import {HomeScreen} from './HomeScreen';

jest.mock('../lib/api');

const mockStorageMap = new Map<string, string>();

jest.mock('../lib/recipeViewHistoryStorage', () => ({
  recipeViewHistoryStorage: {
    getItem: (key: string) => mockStorageMap.get(key) ?? null,
    setItem: (key: string, value: string) => {
      mockStorageMap.set(key, value);
    },
    removeItem: (key: string) => {
      mockStorageMap.delete(key);
    },
  },
}));

let focusEffectCallback: (() => undefined | (() => void)) | undefined;

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useFocusEffect: (callback: () => undefined | (() => void)) => {
      focusEffectCallback = callback;
    },
  };
});

const mockGet = eciperay.recipes.get as jest.Mock;
const mockDelete = eciperay.recipes.delete as jest.Mock;
const mockCreateCookLog = eciperay.cookLogs.create as jest.Mock;
const mockNavigate = jest.fn();

const homeProps = makeTabProps<RootTabParamList, 'Home'>('Home', undefined, {
  navigate: mockNavigate,
});

describe('HomeScreen', () => {
  beforeEach(() => {
    mockStorageMap.clear();
    mockGet.mockResolvedValue(
      makeRecipeDetail({id: 'recipe-1', title: 'Soup'}),
    );
    mockDelete.mockImplementation(async () => {});
    mockCreateCookLog.mockResolvedValue(makeCookLog());
    mockNavigate.mockReset();
    jest.spyOn(Alert, 'alert');
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const renderHome = async () =>
    await renderWithProviders(<HomeScreen {...homeProps} />, makeQueryClient());

  test('renders the title from the en-XA Lingui catalog (#465)', async () => {
    const {findByText} = await renderWithProviders(
      <HomeScreen {...homeProps} />,
      {client: makeQueryClient(), locale: 'en-XA'},
    );
    expect(await findByText('Welcome to Eciperay~')).toBeTruthy();
  });

  test('displays welcome content and actions', async () => {
    const {findByText} = await renderHome();
    expect(await findByText('Welcome to Eciperay')).toBeTruthy();
    expect(await findByText('Browse Recipes')).toBeTruthy();
    expect(await findByText('Add Recipe')).toBeTruthy();
    expect(await findByText('Shared with me')).toBeTruthy();
    expect(await findByText('Recently viewed')).toBeTruthy();
  });

  // The home actions are hrefs now (#248): a press opens the deep
  // link through Linking and the container's linking config routes
  // it to the same destinations the old callbacks navigated to.
  test('opens the recipes deep link from browse action', async () => {
    const {findByText} = await renderHome();
    await findByText('Welcome to Eciperay');
    await fireEvent.press(await findByText('Browse Recipes'));
    expect(Linking.openURL).toHaveBeenCalledWith(recipesHref);
  });

  test('opens the add deep link from add action', async () => {
    const {findByText} = await renderHome();
    await findByText('Welcome to Eciperay');
    await fireEvent.press(await findByText('Add Recipe'));
    expect(Linking.openURL).toHaveBeenCalledWith(addHref);
  });

  test('opens the shared-with-me deep link from home action', async () => {
    const {findByText} = await renderHome();
    await findByText('Welcome to Eciperay');
    await fireEvent.press(await findByText('Shared with me'));
    expect(Linking.openURL).toHaveBeenCalledWith(sharedWithMeHref);
    // Since #412 the shared-with-me entry lands on the unified
    // Recipes browse, so its href IS the Recipes destination.
    expect(sharedWithMeHref).toBe(recipesHref);
  });

  test('shows recently viewed recipes from local history', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const client = makeQueryClient();
    const invalidateSpy = jest
      .spyOn(client, 'invalidateQueries')
      .mockResolvedValue();
    const {findByLabelText} = await renderWithProviders(
      <HomeScreen {...homeProps} />,
      client,
    );
    focusEffectCallback?.();
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.recipes('home-recently-viewed'),
    });
    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith('recipe-1');
    });
    // Row titles are the DS link rows' accessible names on native
    // (the RecipesListView test convention), not plain text nodes.
    expect(await findByLabelText('Soup')).toBeTruthy();
  });

  test.each([
    ['an Error', new Error('storage full')],
    ['a non-Error', 'storage exploded'],
  ])(
    'logs a history prune failure (%s) and still shows the empty state',
    async (_label, failure) => {
      mockGet.mockRejectedValue(new Error('not found'));
      await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
      jest.spyOn(mockStorageMap, 'set').mockImplementation(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- the case value is deliberately an Error or a non-Error to pin both logger branches
        throw failure;
      });
      const {findByText} = await renderHome();
      expect(
        await findByText(
          /Nothing here yet — recipes you peek at will line up here for next time./,
        ),
      ).toBeTruthy();
    },
  );

  test('shows empty state when there is no view history', async () => {
    const {findByText} = await renderHome();
    expect(await findByText(/Nothing here yet — recipes you peek at will line up here for next time./)).toBeTruthy();
  });

  test('opens the recipe deep link when a recipe row is pressed', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText} = await renderHome();
    // Rows are real links in the shared DS row (#532): a press opens
    // the recipe's deep link through Linking.
    await fireEvent.press(await findByLabelText('Soup'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      recipeHref(makeRecipeDetail({id: 'recipe-1', title: 'Soup'})),
    );
  });

  test('offers no delete control on recently viewed rows (#532)', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText, queryByText} = await renderHome();
    await findByLabelText('Soup');
    // Delete lives on the recipe details page only (Stephen,
    // 2026-10-24): the shared DS row renders no delete control.
    expect(queryByText('Delete')).toBeNull();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  test('fetches at most the configured number of recently viewed recipes', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-2');
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-3');
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-4');
    mockGet.mockImplementation(async (id: string) =>
      makeRecipeDetail({id, title: `Recipe ${id}`}),
    );

    const {findByLabelText, queryByLabelText} = await renderHome();

    expect(await findByLabelText('Recipe recipe-4')).toBeTruthy();
    expect(await findByLabelText('Recipe recipe-2')).toBeTruthy();
    expect(queryByLabelText('Recipe recipe-1')).toBeNull();
    expect(mockGet).toHaveBeenCalledTimes(HOME_RECENT_RECIPE_COUNT);
  });
});

/**
 * Cook-log flow on the recently-viewed rows (#532): the DS HomePage
 * renders the row's stars as the log-cook control (unrated: "Log a
 * cook of {title}"; rated: "..., rated {rating} out of 5 stars") and
 * ONE expanded form from the host's `cookLogForm` data prop. These
 * mirror the RecipesListView cook-log tests for the Home host: its
 * onSkip pending guard, its session-token save close, and its
 * reconcile effect that closes the form when the recipe leaves the
 * recently-viewed list.
 */
describe('HomeScreen cook-log flow', () => {
  beforeEach(() => {
    mockStorageMap.clear();
    mockCreateCookLog.mockResolvedValue(makeCookLog());
    mockGet.mockResolvedValue(
      makeRecipeDetail({id: 'recipe-1', title: 'Soup'}),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders the cook time in the row subtitle and opens the form from the unrated row control', async () => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({id: 'recipe-1', title: 'Soup', cookTimeMin: 45}),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText, findByText, queryByText} = await renderWithProviders(
      <HomeScreen {...homeProps} />,
      makeQueryClient(),
    );

    // The subtitle arm: a recipe with cookTimeMin set renders the
    // "· N min" segment in its row subtitle (the row's accessible
    // name carries title + subtitle together).
    expect(
      await findByLabelText('Soup, 4 servings · 45 min · Satiety —'),
    ).toBeTruthy();
    expect(queryByText('How did it go?')).toBeNull();

    await fireEvent.press(await findByLabelText('Log a cook of Soup'));
    expect(await findByText('How did it go?')).toBeTruthy();
  });

  test('opens the form from a rated recipe’s stars', async () => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        id: 'recipe-1',
        title: 'Soup',
        communityRating: {average: 4.5, count: 3, hasStaleRatings: false},
      }),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText, findByText} = await renderWithProviders(
      <HomeScreen {...homeProps} />,
      makeQueryClient(),
    );

    await fireEvent.press(
      await findByLabelText('Log a cook of Soup, rated 4.5 out of 5 stars'),
    );
    expect(await findByText('How did it go?')).toBeTruthy();
  });

  test('saves the cook log through the form and closes it', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText, findByText, queryByText} =
      await renderWithProviders(<HomeScreen {...homeProps} />, makeQueryClient());

    await fireEvent.press(await findByLabelText('Log a cook of Soup'));
    await fireEvent.press(await findByText('Save'));

    const recipe = makeRecipeDetail({id: 'recipe-1', title: 'Soup'});
    await waitFor(() => {
      expect(mockCreateCookLog).toHaveBeenCalledWith(
        recipe.id,
        recipe.versionId,
        {authorStarRating: null, notes: null},
      );
    });
    // The save carried the open form's session token, so its success
    // closes that form.
    await waitFor(() => {
      expect(queryByText('How did it go?')).toBeNull();
    });
    expect(await findByLabelText('Log a cook of Soup')).toBeTruthy();
  });

  test('Skip closes the form when no save is pending', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText, findByText, queryByText} =
      await renderWithProviders(<HomeScreen {...homeProps} />, makeQueryClient());

    await fireEvent.press(await findByLabelText('Log a cook of Soup'));
    await fireEvent.press(await findByText('Skip'));

    await waitFor(() => {
      expect(queryByText('How did it go?')).toBeNull();
    });
    expect(mockCreateCookLog).not.toHaveBeenCalled();
  });

  test('a pending save cannot be skipped away — Skip is guarded until the save settles', async () => {
    let resolveCreate: (cookLog: ReturnType<typeof makeCookLog>) => void =
      () => undefined;
    mockCreateCookLog.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCreate = resolve;
        }),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText, findByText, queryByText} =
      await renderWithProviders(<HomeScreen {...homeProps} />, makeQueryClient());

    await fireEvent.press(await findByLabelText('Log a cook of Soup'));
    await fireEvent.press(await findByText('Save'));
    expect(mockCreateCookLog).toHaveBeenCalledTimes(1);

    // The form's onSkip checks the mutation's pending state: while
    // the save is in flight, Skip must NOT close the form.
    await fireEvent.press(await findByText('Skip'));
    expect(queryByText('How did it go?')).toBeTruthy();
    expect(mockCreateCookLog).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate(makeCookLog());
    });
    await waitFor(() => {
      expect(queryByText('How did it go?')).toBeNull();
    });
  });

  test('falls back to the total time in the subtitle when the recipe has no cook time (#899)', async () => {
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        id: 'recipe-1',
        title: 'Soup',
        cookTimeMin: null,
        totalTimeMin: 45,
      }),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText} = await renderWithProviders(
      <HomeScreen {...homeProps} />,
      makeQueryClient(),
    );
    expect(
      await findByLabelText('Soup, 4 servings · 45 min · Satiety —'),
    ).toBeTruthy();
  });

  test('omits the cook-time segment from the subtitle when the recipe has no cook time', async () => {
    mockGet.mockResolvedValue(
      // #899: the subtitle falls back to totalTimeMin when cookTimeMin
      // is null, so both must be null to omit the time segment.
      makeRecipeDetail({
        id: 'recipe-1',
        title: 'Soup',
        cookTimeMin: null,
        totalTimeMin: null,
      }),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    const {findByLabelText} = await renderWithProviders(
      <HomeScreen {...homeProps} />,
      makeQueryClient(),
    );
    expect(
      await findByLabelText('Soup, 4 servings · Satiety —'),
    ).toBeTruthy();
  });

  test('a save completing after its form was replaced does not close the replacement form', async () => {
    const soup = makeRecipeDetail({id: 'recipe-1', title: 'Soup'});
    const stew = makeRecipeDetail({id: 'recipe-2', title: 'Stew'});
    mockGet.mockImplementation(async (id: string) =>
      id === 'recipe-2' ? stew : soup,
    );
    let resolveCreate: (cookLog: ReturnType<typeof makeCookLog>) => void =
      () => undefined;
    mockCreateCookLog.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCreate = resolve;
        }),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-2');
    const {findByLabelText, findByText, queryByText} =
      await renderWithProviders(<HomeScreen {...homeProps} />, makeQueryClient());

    // Start Soup's save, then replace its form with Stew's before
    // the save lands: each opening mints a new form-session token.
    await fireEvent.press(await findByLabelText('Log a cook of Soup'));
    await fireEvent.press(await findByText('Save'));
    expect(mockCreateCookLog).toHaveBeenCalledTimes(1);
    await fireEvent.press(await findByLabelText('Log a cook of Stew'));
    expect(await findByText('How did it go?')).toBeTruthy();

    await act(async () => {
      resolveCreate(makeCookLog());
    });
    // Soup's save carried the old session token, so it must not
    // close Stew's replacement form.
    expect(queryByText('How did it go?')).toBeTruthy();
  });

  test('the form closes when its recipe leaves the list and stays closed when it returns', async () => {
    const soup = makeRecipeDetail({id: 'recipe-1', title: 'Soup'});
    const stew = makeRecipeDetail({id: 'recipe-2', title: 'Stew'});
    mockGet.mockImplementation(async (id: string) =>
      id === 'recipe-2' ? stew : soup,
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-1');
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-2');
    const client = makeQueryClient();
    const {findByLabelText, findByText, queryByText} =
      await renderWithProviders(<HomeScreen {...homeProps} />, client);

    await fireEvent.press(await findByLabelText('Log a cook of Soup'));
    expect(await findByText('How did it go?')).toBeTruthy();

    // The recipe leaves the recently-viewed list (query data no
    // longer contains it): the reconcile effect closes its form.
    await act(async () => {
      client.setQueryData(queryKeys.recipes('home-recently-viewed'), [stew]);
    });
    await waitFor(() => {
      expect(queryByText('How did it go?')).toBeNull();
    });

    // And when the recipe returns, it comes back closed.
    await act(async () => {
      client.setQueryData(queryKeys.recipes('home-recently-viewed'), [
        stew,
        soup,
      ]);
    });
    expect(queryByText('How did it go?')).toBeNull();
    expect(await findByLabelText('Log a cook of Soup')).toBeTruthy();
  });
});
