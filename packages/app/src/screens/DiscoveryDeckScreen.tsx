import {
  appendDeckItems,
  buildRecipePermalink,
  deckSignalInput,
  discoveryFeedInfiniteQueryOptions,
  formatDiscoveryListMeta,
  resolveRecipeBylineAuthor,
  queryKeys,
  removeDeckItem,
  useAuth,
  WEB_APP_BASE_URL,
} from '@eciperay/client';
import type {DiscoveryFeedItem} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {useCallback, useEffect, useRef, useState} from 'react';

import {
  DiscoveryDeckView,
  type DiscoveryDeckItem,
} from '../hosts/recipes/DiscoveryDeckView';
import {eciperay} from '../lib/api';
import type {RecipesStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RecipesStackParamList, 'DiscoveryDeck'>;

/** How far ahead of the deck's end the next feed page is fetched. */
const DECK_PREFETCH_REMAINING = 3;

/**
 * The native discovery swipe deck (#794 tranche 5): a full-screen
 * deck over the signed-in ranked discovery feed
 * (`GET /discovery/feed`), entered from the Recipes list header.
 *
 * The screen owns the deck behavior from Stephen's approved #622
 * amendment (recorded on #794): swipe up (or Skip) advances past a
 * card and posts ONE soft signal for it — interest when the dwell
 * reached 4s or the recipe detail was opened from the card,
 * disinterest when it was passed in under 1.5s, nothing in between
 * (the thresholds live in the client's discoveryDeck module). The
 * Save button saves (`PUT /discovery/saved/:id`) and the Not
 * interested button hard-hides (`PUT /discovery/hidden/:id`); both
 * are explicit actions that supersede the soft signal, so advancing
 * via a button posts none. Saved and hidden cards drop out of the
 * local queue at once and never re-enter it (the feed already
 * excludes hard hides server-side; the queue filter keeps a saved
 * card from resurfacing from an already-fetched page).
 *
 * The DS deck page the #794 plan sequenced first has not shipped
 * in @spudly/ui, so the presentation is the app host's
 * DiscoveryDeckView (RN primitives, the #888 pattern) and only the
 * wiring lives here.
 */
export const DiscoveryDeckScreen = ({navigation}: Props) => {
  const {i18n} = useLingui();
  const {session} = useAuth();
  const userId = session?.user.id ?? 'anonymous';
  const queryClient = useQueryClient();

  const feedQuery = useInfiniteQuery({
    ...discoveryFeedInfiniteQueryOptions(
      params => eciperay.discovery.feed(params),
      userId,
    ),
    enabled: session !== null,
  });

  // The deck queue: feed pages append in ranked order; a card the
  // viewer has advanced past (skipped, saved, or hidden) is removed
  // by id and can never re-enter from a later page.
  const [queue, setQueue] = useState<DiscoveryFeedItem[]>([]);
  const removedIdsRef = useRef<ReadonlySet<string>>(new Set());
  const pagesSeenRef = useRef(0);

  useEffect(() => {
    const pages = feedQuery.data?.pages ?? [];
    if (pages.length === pagesSeenRef.current) {
      return;
    }
    const fresh = pages.slice(pagesSeenRef.current);
    pagesSeenRef.current = pages.length;
    setQueue(current =>
      fresh.reduce(
        (acc, page) => appendDeckItems(acc, page, removedIdsRef.current),
        current,
      ),
    );
  }, [feedQuery.data]);

  const current = queue[0] ?? null;

  // Dwell timing: the clock starts when a card becomes the top of
  // the deck and is read when the card is advanced past. Opening
  // the detail marks the card as interest regardless of dwell.
  const shownAtRef = useRef<number>(Date.now());
  const detailOpenedRef = useRef(false);
  const currentIdRef = useRef<string | null>(null);
  useEffect(() => {
    /* istanbul ignore else -- the effect re-runs only when the head card's identity changes (appendDeckItems preserves item references), which is exactly when its id differs from the tracked ref; the no-change arm is the steady state and cannot be driven through the UI */
    if (current?.id !== currentIdRef.current) {
      currentIdRef.current = current?.id ?? null;
      shownAtRef.current = Date.now();
      detailOpenedRef.current = false;
    }
  }, [current]);

  // Keep the feed ahead of the deck: fetch the next page before the
  // queue runs dry, so advancing never lands on a loading gap.
  useEffect(() => {
    if (
      queue.length <= DECK_PREFETCH_REMAINING &&
      feedQuery.hasNextPage &&
      !feedQuery.isFetchingNextPage
    ) {
      void feedQuery.fetchNextPage();
    }
  }, [queue.length, feedQuery]);

  const invalidateDeckQueries = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.discoveryFeed(userId),
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.savedRecipes(userId),
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.hiddenRecipes(userId),
    });
  }, [queryClient, userId]);

  const saveMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.discovery.save(recipeId),
    onSuccess: invalidateDeckQueries,
  });
  const hideMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.discovery.hide(recipeId),
    onSuccess: invalidateDeckQueries,
  });
  const signalMutation = useMutation({
    mutationFn: ({
      recipeId,
      input,
    }: {
      recipeId: string;
      input: NonNullable<ReturnType<typeof deckSignalInput>>;
    }) => eciperay.discovery.recordSignal(recipeId, input),
  });

  const advance = useCallback(
    (recipeId: string) => {
      removedIdsRef.current = new Set([...removedIdsRef.current, recipeId]);
      setQueue(currentQueue => removeDeckItem(currentQueue, recipeId));
    },
    [],
  );

  const handleSkip = useCallback(() => {
    /* istanbul ignore next -- the deck View only wires these actions when a card is current, so the no-card arm cannot be driven through the UI */
    if (!current) {
      return;
    }
    const input = deckSignalInput({
      dwellMs: Date.now() - shownAtRef.current,
      detailOpened: detailOpenedRef.current,
    });
    if (input) {
      signalMutation.mutate({recipeId: current.id, input});
    }
    advance(current.id);
  }, [current, advance, signalMutation]);

  const handleLike = useCallback(() => {
    /* istanbul ignore next -- the deck View only wires these actions when a card is current, so the no-card arm cannot be driven through the UI */
    if (!current) {
      return;
    }
    saveMutation.mutate(current.id);
    advance(current.id);
  }, [current, advance, saveMutation]);

  const handleDislike = useCallback(() => {
    /* istanbul ignore next -- the deck View only wires these actions when a card is current, so the no-card arm cannot be driven through the UI */
    if (!current) {
      return;
    }
    hideMutation.mutate(current.id);
    advance(current.id);
  }, [current, advance, hideMutation]);

  const handleOpenDetail = useCallback(() => {
    /* istanbul ignore next -- the deck View only wires these actions when a card is current, so the no-card arm cannot be driven through the UI */
    if (!current) {
      return;
    }
    detailOpenedRef.current = true;
    navigation.navigate('RecipeDetail', {
      recipeId: current.id,
      slug: current.slug,
    });
  }, [current, navigation]);

  // Byline follows Stephen's provenance rule (#1132): an imported
  // recipe credits its provenance author or no one, never the importer.
  const bylineAuthor = current ? resolveRecipeBylineAuthor(current) : null;

  const deckItem: DiscoveryDeckItem | null = current
    ? {
        id: current.id,
        title: current.title,
        subtitle: `${bylineAuthor ? i18n._({id: 'recipes.authorByline', message: 'By {authorName} · ', values: {authorName: bylineAuthor}}) : ''}${formatDiscoveryListMeta(current)}`,
        imageUrl: current.imageUrl,
        href: buildRecipePermalink(WEB_APP_BASE_URL, current),
      }
    : null;

  return (
    <DiscoveryDeckView
      item={deckItem}
      isLoading={feedQuery.isLoading}
      errorMessage={
        feedQuery.isError && !current
          ? i18n._({
              id: 'discover.deckError',
              message: "Couldn't load recipes. Check your connection and try again.",
            })
          : null
      }
      onRetry={() => {
        void feedQuery.refetch();
      }}
      onLike={handleLike}
      onDislike={handleDislike}
      onSkip={handleSkip}
      onOpenDetail={handleOpenDetail}
      onClose={navigation.goBack}
    />
  );
};
