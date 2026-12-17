// NOTE: every fireEvent in this file is awaited — RNTL v14's
// fireEvent is async (see RecipesHeaderSearch.test.tsx).
import {fireEvent} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../../__tests__/testUtils';

import {
  DiscoveryDeckToggle,
  DiscoveryDeckView,
  type DiscoveryDeckItem,
} from './DiscoveryDeckView';

const item: DiscoveryDeckItem = {
  id: 'recipe-1',
  title: 'Pasta',
  subtitle: 'By Pat Public · ★ 4.5',
  imageUrl: null,
  href: 'https://www.eciperay.com/recipe/recipe-1/pasta',
};

const handlers = () => ({
  onRetry: jest.fn(),
  onLike: jest.fn(),
  onDislike: jest.fn(),
  onSkip: jest.fn(),
  onOpenDetail: jest.fn(),
  onClose: jest.fn(),
});

describe('DiscoveryDeckToggle (#794 tranche 5)', () => {
  test('renders a Swipe deck button whose press opens the deck', async () => {
    const onOpen = jest.fn();
    const {getByText} = await renderWithProviders(
      <DiscoveryDeckToggle onOpen={onOpen} />,
    );

    await fireEvent.press(getByText('Swipe deck'));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('DiscoveryDeckView (#794 tranche 5)', () => {
  test('renders the current card with its title only (#794 T4)', async () => {
    const {getByText, queryByText} = await renderWithProviders(
      <DiscoveryDeckView item={item} isLoading={false} errorMessage={null} {...handlers()} />,
    );

    expect(getByText('Pasta')).toBeTruthy();
    // @spudly/ui 19's DiscoveryCard carries no subtitle: the deck
    // item's meta line no longer renders on the card.
    expect(queryByText('By Pat Public · ★ 4.5')).toBeNull();
  });

  test('Save fires onLike and Not interested fires onDislike', async () => {
    const h = handlers();
    const {getByLabelText} = await renderWithProviders(
      <DiscoveryDeckView item={item} isLoading={false} errorMessage={null} {...h} />,
    );

    await fireEvent.press(getByLabelText('Save Pasta'));
    expect(h.onLike).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText('Not interested in Pasta'));
    expect(h.onDislike).toHaveBeenCalledTimes(1);
  });

  test('the Skip button fires onSkip', async () => {
    const h = handlers();
    const {getByLabelText} = await renderWithProviders(
      <DiscoveryDeckView item={item} isLoading={false} errorMessage={null} {...h} />,
    );

    await fireEvent.press(getByLabelText('Skip Pasta'));
    expect(h.onSkip).toHaveBeenCalledTimes(1);
  });

  test('pressing the card fires onOpenDetail', async () => {
    const h = handlers();
    const {getByLabelText} = await renderWithProviders(
      <DiscoveryDeckView item={item} isLoading={false} errorMessage={null} {...h} />,
    );

    await fireEvent.press(getByLabelText('View Pasta'));
    expect(h.onOpenDetail).toHaveBeenCalledTimes(1);
  });

  test('a swipe up past the threshold fires onSkip; a short touch does not', async () => {
    const h = handlers();
    const {getByTestId} = await renderWithProviders(
      <DiscoveryDeckView item={item} isLoading={false} errorMessage={null} {...h} />,
    );
    const deck = getByTestId('discovery-deck');

    await fireEvent(deck, 'touchStart', {nativeEvent: {pageY: 300}});
    await fireEvent(deck, 'touchEnd', {nativeEvent: {pageY: 280}});
    expect(h.onSkip).not.toHaveBeenCalled();

    await fireEvent(deck, 'touchStart', {nativeEvent: {pageY: 300}});
    await fireEvent(deck, 'touchEnd', {nativeEvent: {pageY: 200}});
    expect(h.onSkip).toHaveBeenCalledTimes(1);
  });

  test('a touch end with no preceding touch start does not fire onSkip', async () => {
    const h = handlers();
    const {getByTestId} = await renderWithProviders(
      <DiscoveryDeckView item={item} isLoading={false} errorMessage={null} {...h} />,
    );
    const deck = getByTestId('discovery-deck');

    await fireEvent(deck, 'touchEnd', {nativeEvent: {pageY: 100}});
    expect(h.onSkip).not.toHaveBeenCalled();
  });

  test('a swipe down never fires onSkip', async () => {
    const h = handlers();
    const {getByTestId} = await renderWithProviders(
      <DiscoveryDeckView item={item} isLoading={false} errorMessage={null} {...h} />,
    );
    const deck = getByTestId('discovery-deck');

    await fireEvent(deck, 'touchStart', {nativeEvent: {pageY: 100}});
    await fireEvent(deck, 'touchEnd', {nativeEvent: {pageY: 300}});
    expect(h.onSkip).not.toHaveBeenCalled();
  });

  test('the loading state names itself and still offers Close', async () => {
    const h = handlers();
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckView item={null} isLoading errorMessage={null} {...h} />,
    );

    expect(getByText('Loading recipes…')).toBeTruthy();
    await fireEvent.press(getByLabelText('Close'));
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  test('the error state shows the message and retries', async () => {
    const h = handlers();
    const {getByText, getByLabelText} = await renderWithProviders(
      <DiscoveryDeckView
        item={null}
        isLoading={false}
        errorMessage="Couldn't load recipes."
        {...h}
      />,
    );

    expect(getByText("Couldn't load recipes.")).toBeTruthy();
    await fireEvent.press(getByLabelText('Try again'));
    expect(h.onRetry).toHaveBeenCalledTimes(1);
  });

  test('the empty state names saving and following as how more recipes surface', async () => {
    const {getByText} = await renderWithProviders(
      <DiscoveryDeckView item={null} isLoading={false} errorMessage={null} {...handlers()} />,
    );

    expect(getByText("You're all caught up")).toBeTruthy();
    expect(
      getByText('Save recipes or follow authors to surface more recipes here.'),
    ).toBeTruthy();
  });
});
