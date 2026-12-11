// NOTE: every fireEvent in this file is awaited — RNTL v14's
// fireEvent is async (see RecipesHeaderSearch.test.tsx).
import {fireEvent, waitFor} from '@testing-library/react-native';
import React from 'react';

import {makePublicRecipeDiscoveryItem} from '../__tests__/fixtures/recipe';
import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import type {RecipesStackParamList} from '../navigation/types';

import {DiscoveryDeckScreen} from './DiscoveryDeckScreen';

jest.mock('../lib/api');

const mockUseAuth = jest.fn(
  (): {session: {user: {id: string}} | null; isLoading: boolean} => ({
    session: {user: {id: 'user-1'}},
    isLoading: false,
  }),
);

jest.mock('@eciperay/client', () => ({
  ...jest.requireActual('@eciperay/client'),
  useAuth: () => mockUseAuth(),
}));

const mockFeed = eciperay.discovery.feed as jest.Mock;
const mockSave = eciperay.discovery.save as jest.Mock;
const mockHide = eciperay.discovery.hide as jest.Mock;
const mockRecordSignal = eciperay.discovery.recordSignal as jest.Mock;

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

const screenProps = makeStackProps<RecipesStackParamList, 'DiscoveryDeck'>(
  'DiscoveryDeck',
  undefined,
  {navigate: mockNavigate, goBack: mockGoBack},
);

const feedItem = (id: string, title: string) => ({
  ...makePublicRecipeDiscoveryItem({id, title, slug: `slug-${id}`}),
  authorId: 'author-1',
  discoveryScore: 1,
  fromFollowee: false,
  savedByFollowee: false,
});

describe('DiscoveryDeckScreen (#794 tranche 5)', () => {
  let now: number;
  let dateNowSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockSave.mockResolvedValue({});
    mockHide.mockResolvedValue({});
    mockRecordSignal.mockResolvedValue({});
    now = 100_000;
    dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => now);
  });

  afterEach(() => {
    dateNowSpy.mockRestore();
  });

  test('pages the ranked feed and shows the first card', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta'), feedItem('r2', 'Salad')]);
    const {getByText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );

    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });
    expect(mockFeed).toHaveBeenCalledWith({limit: expect.any(Number), offset: 0});
  });

  test('Save saves the recipe, posts no signal, and advances', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta'), feedItem('r2', 'Salad')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });

    now += 600;
    await fireEvent.press(getByLabelText('Save Pasta'));

    expect(mockSave).toHaveBeenCalledWith('r1');
    expect(mockRecordSignal).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(getByText('Salad')).toBeTruthy();
    });
  });

  test('Not interested hard-hides the recipe, posts no signal, and advances', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta'), feedItem('r2', 'Salad')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });

    now += 600;
    await fireEvent.press(getByLabelText('Not interested in Pasta'));

    expect(mockHide).toHaveBeenCalledWith('r1');
    expect(mockRecordSignal).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(getByText('Salad')).toBeTruthy();
    });
  });

  test('a quick skip posts a disinterest signal with the dwell time', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta'), feedItem('r2', 'Salad')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });

    now += 600;
    await fireEvent.press(getByLabelText('Skip Pasta'));

    expect(mockRecordSignal).toHaveBeenCalledWith('r1', {
      signal: 'disinterest',
      dwellMs: 600,
    });
    await waitFor(() => {
      expect(getByText('Salad')).toBeTruthy();
    });
  });

  test('a skip after a long dwell posts an interest signal', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta'), feedItem('r2', 'Salad')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });

    now += 5000;
    await fireEvent.press(getByLabelText('Skip Pasta'));

    expect(mockRecordSignal).toHaveBeenCalledWith('r1', {
      signal: 'interest',
      dwellMs: 5000,
    });
  });

  test('a skip in the in-between dwell band posts no signal', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta'), feedItem('r2', 'Salad')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });

    now += 2500;
    await fireEvent.press(getByLabelText('Skip Pasta'));

    expect(mockRecordSignal).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(getByText('Salad')).toBeTruthy();
    });
  });

  test('opening the detail makes a later quick skip an interest signal', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta'), feedItem('r2', 'Salad')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });

    await fireEvent.press(getByLabelText('View Pasta'));
    expect(mockNavigate).toHaveBeenCalledWith('RecipeDetail', {
      recipeId: 'r1',
      slug: 'slug-r1',
    });

    now += 600;
    await fireEvent.press(getByLabelText('Skip Pasta'));
    expect(mockRecordSignal).toHaveBeenCalledWith('r1', {
      signal: 'interest',
      dwellMs: 600,
    });
  });

  test('exhausting the deck shows the empty state', async () => {
    mockFeed.mockResolvedValue([feedItem('r1', 'Pasta')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });

    now += 2500;
    await fireEvent.press(getByLabelText('Skip Pasta'));

    await waitFor(() => {
      expect(getByText("You're all caught up")).toBeTruthy();
    });
  });

  test('prefetches the next page when the queue runs low', async () => {
    const page1 = Array.from({length: 20}, (_, i) =>
      feedItem(`r${i + 1}`, `Recipe ${i + 1}`),
    );
    mockFeed.mockResolvedValueOnce(page1).mockResolvedValue([]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(getByText('Recipe 1')).toBeTruthy();
    });
    // Advance until only the prefetch threshold (3) remains queued.
    for (let i = 1; i <= 17; i++) {
      now += 2500;
      await fireEvent.press(getByLabelText(`Skip Recipe ${i}`));
    }

    await waitFor(() => {
      expect(mockFeed).toHaveBeenCalledWith({limit: 20, offset: 20});
    });
    expect(getByText('Recipe 18')).toBeTruthy();
  });

  test('retrying a failed feed refetches and shows the deck', async () => {
    mockFeed
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue([feedItem('r1', 'Pasta')]);
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );
    await waitFor(() => {
      expect(
        getByText("Couldn't load recipes. Check your connection and try again."),
      ).toBeTruthy();
    });

    await fireEvent.press(getByLabelText('Try again'));

    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });
    expect(mockFeed).toHaveBeenCalledTimes(2);
  });

  test('a signed-out viewer gets the empty state and no feed fetch', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    const {getByText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );

    await waitFor(() => {
      expect(getByText("You're all caught up")).toBeTruthy();
    });
    expect(mockFeed).not.toHaveBeenCalled();
  });

  test('a card without an author display name shows no byline', async () => {
    mockFeed.mockResolvedValue([
      {...feedItem('r1', 'Pasta'), authorDisplayName: null},
    ]);
    const {getByText, queryByText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );

    await waitFor(() => {
      expect(getByText('Pasta')).toBeTruthy();
    });
    expect(queryByText(/Pat Public/)).toBeNull();
  });

  test('a failed feed shows the deck error state', async () => {
    mockFeed.mockRejectedValue(new Error('offline'));
    const {getByText} = await renderWithProviders(
      <DiscoveryDeckScreen {...screenProps} />,
    );

    await waitFor(() => {
      expect(
        getByText("Couldn't load recipes. Check your connection and try again."),
      ).toBeTruthy();
    });
  });
});
