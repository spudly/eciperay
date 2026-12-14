import type {
  DiscoveryFeedItem,
  RecipeInterestSignalKind,
  RecordInterestSignalInput,
} from '@eciperay/types';

/**
 * Native discovery swipe deck (#794 tranche 5): pure deck logic both
 * the deck screen and its tests share (the deck is a host surface in
 * packages/app), per Stephen's #622 approval (2026-11-21 amendment)
 * and the #794 plan, with no UI/gesture code: scroll/swipe up skips;
 * like saves and dislike hard-hides (explicit actions record NO
 * signal); skipping posts ONE soft signal — 'interest' at/above the
 * dwell threshold or if detail opened, 'disinterest' under its
 * threshold, none in between. Signals feed ranking only, not saves/hides.
 */

/** Dwell at or above this many milliseconds reads as interest. */
export const DECK_INTEREST_DWELL_MS = 4000;

/** Dwell under this many milliseconds reads as disinterest. */
export const DECK_DISINTEREST_DWELL_MS = 1500;

/**
 * The signal kind for one deck advance, or null when the advance
 * records no signal (the in-between dwell band).
 */
export const deckSignalKind = ({
  dwellMs,
  detailOpened,
}: {
  dwellMs: number;
  detailOpened: boolean;
}): RecipeInterestSignalKind | null => {
  if (detailOpened || dwellMs >= DECK_INTEREST_DWELL_MS) {
    return 'interest';
  }
  if (dwellMs < DECK_DISINTEREST_DWELL_MS) {
    return 'disinterest';
  }
  return null;
};

/**
 * The `POST /discovery/signals/:recipeId` body for one skip advance,
 * or null when no signal should be posted.
 */
export const deckSignalInput = ({
  dwellMs,
  detailOpened,
}: {
  dwellMs: number;
  detailOpened: boolean;
}): RecordInterestSignalInput | null => {
  const signal = deckSignalKind({dwellMs, detailOpened});
  return signal ? {signal, dwellMs} : null;
};

/**
 * Append a freshly fetched feed page to the deck queue: items keep
 * feed (ranked) order, and an item already queued — or already
 * removed from the deck — never re-enters it. Saved and hidden
 * recipes are removed by id (see removeDeckItem), and the feed
 * itself already excludes the viewer's hard hides, so a removed id
 * staying removed here is what keeps a saved/hidden card from
 * reappearing when a later page lands.
 */
export const appendDeckItems = (
  queue: DiscoveryFeedItem[],
  incoming: DiscoveryFeedItem[],
  removedIds: ReadonlySet<string>,
): DiscoveryFeedItem[] => {
  const seen = new Set(queue.map(item => item.id));
  const next = [...queue];
  for (const item of incoming) {
    if (seen.has(item.id) || removedIds.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    next.push(item);
  }
  return next;
};

/** Remove one item from the deck queue by recipe id. */
export const removeDeckItem = (
  queue: DiscoveryFeedItem[],
  recipeId: string,
): DiscoveryFeedItem[] => queue.filter(item => item.id !== recipeId);
