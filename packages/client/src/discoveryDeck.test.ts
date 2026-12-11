import type {DiscoveryFeedItem} from '@eciperay/types';

import {
  appendDeckItems,
  DECK_DISINTEREST_DWELL_MS,
  DECK_INTEREST_DWELL_MS,
  deckSignalInput,
  deckSignalKind,
  removeDeckItem,
} from './discoveryDeck.js';

const feedItem = (id: string): DiscoveryFeedItem =>
  ({
    id,
    slug: `recipe-${id}`,
    title: `Recipe ${id}`,
    authorId: 'author-1',
    discoveryScore: 1,
    fromFollowee: false,
    savedByFollowee: false,
  }) as DiscoveryFeedItem;

describe('deckSignalKind (#794 tranche 5)', () => {
  test('dwell at or above the interest threshold is interest', () => {
    expect(
      deckSignalKind({dwellMs: DECK_INTEREST_DWELL_MS, detailOpened: false}),
    ).toBe('interest');
    expect(deckSignalKind({dwellMs: 30_000, detailOpened: false})).toBe(
      'interest',
    );
  });

  test('opening the detail is interest even on a short dwell', () => {
    expect(deckSignalKind({dwellMs: 200, detailOpened: true})).toBe(
      'interest',
    );
  });

  test('passing in under the disinterest threshold is disinterest', () => {
    expect(
      deckSignalKind({
        dwellMs: DECK_DISINTEREST_DWELL_MS - 1,
        detailOpened: false,
      }),
    ).toBe('disinterest');
    expect(deckSignalKind({dwellMs: 0, detailOpened: false})).toBe(
      'disinterest',
    );
  });

  test('the dwell band in between records no signal', () => {
    expect(
      deckSignalKind({
        dwellMs: DECK_DISINTEREST_DWELL_MS,
        detailOpened: false,
      }),
    ).toBeNull();
    expect(
      deckSignalKind({
        dwellMs: DECK_INTEREST_DWELL_MS - 1,
        detailOpened: false,
      }),
    ).toBeNull();
  });
});

describe('deckSignalInput (#794 tranche 5)', () => {
  test('carries the signal kind and the measured dwell', () => {
    expect(deckSignalInput({dwellMs: 5000, detailOpened: false})).toEqual({
      signal: 'interest',
      dwellMs: 5000,
    });
    expect(deckSignalInput({dwellMs: 900, detailOpened: false})).toEqual({
      signal: 'disinterest',
      dwellMs: 900,
    });
  });

  test('is null in the no-signal band', () => {
    expect(deckSignalInput({dwellMs: 2500, detailOpened: false})).toBeNull();
  });
});

describe('appendDeckItems (#794 tranche 5)', () => {
  test('appends a new page in feed order after the queued items', () => {
    const queue = appendDeckItems(
      [feedItem('1')],
      [feedItem('2'), feedItem('3')],
      new Set(),
    );
    expect(queue.map(item => item.id)).toEqual(['1', '2', '3']);
  });

  test('an item already queued is not duplicated by a later page', () => {
    const queue = appendDeckItems(
      [feedItem('1'), feedItem('2')],
      [feedItem('2'), feedItem('3')],
      new Set(),
    );
    expect(queue.map(item => item.id)).toEqual(['1', '2', '3']);
  });

  test('a removed (saved/hidden/skipped) item never re-enters the queue', () => {
    const queue = appendDeckItems(
      [],
      [feedItem('1'), feedItem('2')],
      new Set(['1']),
    );
    expect(queue.map(item => item.id)).toEqual(['2']);
  });
});

describe('removeDeckItem (#794 tranche 5)', () => {
  test('removes only the named item', () => {
    const queue = removeDeckItem([feedItem('1'), feedItem('2')], '1');
    expect(queue.map(item => item.id)).toEqual(['2']);
  });

  test('removing an absent item leaves the queue unchanged', () => {
    const queue = removeDeckItem([feedItem('1')], 'nope');
    expect(queue.map(item => item.id)).toEqual(['1']);
  });
});
