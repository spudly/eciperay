import {useLingui} from '@lingui/react';
import {DiscoveryCard} from '@spudly/ui/widgets/content/DiscoveryCard';
import {useRef} from 'react';
import {Pressable, Text, View} from 'react-native';

/**
 * The native discovery swipe deck's view (#794 tranche 5): one
 * full-screen discovery card at a time, composed from React Native
 * primitives with no local styling — the RecipesHeaderSearch host
 * pattern (#888), because @spudly/ui's package root is pages-only
 * (#298) and no DS deck page exists. The #794 plan's DS deck page
 * (filed-issue step) has not shipped in @spudly/ui, so the deck's
 * presentation lives here until the DS ships that surface; the
 * screen owns every behavior (feed paging, dwell timing, signals,
 * save/hide mutations) and this view only renders the current card
 * and reports intents.
 *
 * Behavior (Stephen's #622 amendment, approved on #794): swiping up
 * past the card is a skip (the screen turns the dwell into the soft
 * interest/disinterest signal); the Save button saves the recipe;
 * the Not interested button hard-hides it; the View button opens
 * the recipe detail, which the screen counts as interest when the
 * card is later advanced past. Every control is a real button with
 * an accessible name naming its recipe — there are no
 * gesture-only actions.
 */

/** Upward travel (dp) past which a touch reads as a swipe-up skip. */
const DECK_SWIPE_UP_THRESHOLD = 50;

/** One deck card's view-model, composed by the screen. */
export type DiscoveryDeckItem = {
  id: string;
  title: string;
  /** The app's discovery meta line (author byline + rating/satiety). */
  subtitle?: string;
  imageUrl?: string | null;
  /** The recipe's permalink, built by the screen (the DS card's href). */
  href: string;
};

type DiscoveryDeckViewProps = {
  /** The card on top of the deck, or null when the deck is empty. */
  item: DiscoveryDeckItem | null;
  /** The first feed page is still loading. */
  isLoading: boolean;
  /** The first feed page failed (with no card to show). */
  errorMessage: string | null;
  /** Retry the failed first page. */
  onRetry: () => void;
  /** Save the current card (the like button) and advance. */
  onLike: () => void;
  /** Hard-hide the current card (the dislike button) and advance. */
  onDislike: () => void;
  /** Skip the current card (swipe up or the Skip button). */
  onSkip: () => void;
  /** Open the current card's recipe detail. */
  onOpenDetail: () => void;
  /** Leave the deck. */
  onClose: () => void;
};

type DiscoveryDeckToggleProps = {
  /** Open the deck (the Recipes list header entry). */
  onOpen: () => void;
};

/**
 * The deck's entry affordance in the Recipes list header (the
 * collapsed header's right slot, next to the search toggle): a
 * labeled button — it navigates, but native headers carry buttons,
 * matching the header search toggle's treatment (#888).
 */
export const DiscoveryDeckToggle = ({onOpen}: DiscoveryDeckToggleProps) => {
  const {i18n} = useLingui();
  const label = i18n._({id: 'discover.deckToggle', message: 'Swipe deck'});
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onOpen}>
      <Text>{label}</Text>
    </Pressable>
  );
};

export const DiscoveryDeckView = ({
  item,
  isLoading,
  errorMessage,
  onRetry,
  onLike,
  onDislike,
  onSkip,
  onOpenDetail,
  onClose,
}: DiscoveryDeckViewProps) => {
  const {i18n} = useLingui();
  const touchStartY = useRef<number | null>(null);

  const closeLabel = i18n._({id: 'discover.deckClose', message: 'Close'});

  if (isLoading) {
    return (
      <View>
        <Text>
          {i18n._({id: 'discover.deckLoading', message: 'Loading recipes…'})}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
        >
          <Text>{closeLabel}</Text>
        </Pressable>
      </View>
    );
  }

  if (errorMessage) {
    return (
      <View>
        <Text>{errorMessage}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n._({
            id: 'discover.deckRetry',
            message: 'Try again',
          })}
          onPress={onRetry}
        >
          <Text>{i18n._({id: 'discover.deckRetry', message: 'Try again'})}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
        >
          <Text>{closeLabel}</Text>
        </Pressable>
      </View>
    );
  }

  if (!item) {
    // The deck is exhausted: the empty state names saving and
    // following as how more recipes surface (the #794 plan's deck
    // empty state) — the ranked feed grows from those two actions.
    return (
      <View>
        <Text>
          {i18n._({
            id: 'discover.deckEmptyTitle',
            message: "You're all caught up",
          })}
        </Text>
        <Text>
          {i18n._({
            id: 'discover.deckEmptyBody',
            message:
              'Save recipes or follow authors to surface more recipes here.',
          })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
        >
          <Text>{closeLabel}</Text>
        </Pressable>
      </View>
    );
  }

  const saveLabel = i18n._({
    id: 'discover.deckSaveLabel',
    message: 'Save {title}',
    values: {title: item.title},
  });
  const hideLabel = i18n._({
    id: 'discover.deckHideLabel',
    message: 'Not interested in {title}',
    values: {title: item.title},
  });
  const skipLabel = i18n._({
    id: 'discover.deckSkipLabel',
    message: 'Skip {title}',
    values: {title: item.title},
  });
  const viewLabel = i18n._({
    id: 'discover.deckViewLabel',
    message: 'View {title}',
    values: {title: item.title},
  });

  return (
    <View
      testID="discovery-deck"
      onTouchStart={event => {
        touchStartY.current = event.nativeEvent.pageY;
      }}
      onTouchEnd={event => {
        const startY = touchStartY.current;
        touchStartY.current = null;
        if (startY === null) {
          return;
        }
        // Swipe up = skip. Downward and short touches are not skips;
        // button taps bubble a touch end here too, but their travel
        // is ~0, so they never cross the threshold.
        if (startY - event.nativeEvent.pageY > DECK_SWIPE_UP_THRESHOLD) {
          onSkip();
        }
      }}
    >
      {/* The card itself is the DS DiscoveryCard (its thumbnail
          geometry and accessible name are DS-owned); on native the
          card carries link semantics but cannot navigate, so the
          detail opens through the explicit View button below —
          which is also what marks the card as detail-opened for
          the screen's interest signal. */}
      {/* @spudly/ui 19's DiscoveryCard (#1205) carries no subtitle:
          the tile is photo + title only, so the deck item's meta line
          is no longer passed to the card. */}
      <DiscoveryCard title={item.title} imageUrl={item.imageUrl} href={item.href} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={viewLabel}
        onPress={onOpenDetail}
      >
        <Text>{viewLabel}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={saveLabel}
        onPress={onLike}
      >
        <Text>{i18n._({id: 'discover.actionSave', message: 'Save'})}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hideLabel}
        onPress={onDislike}
      >
        <Text>
          {i18n._({
            id: 'discover.actionNotInterested',
            message: 'Not interested',
          })}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={skipLabel}
        onPress={onSkip}
      >
        <Text>{i18n._({id: 'discover.deckSkip', message: 'Skip'})}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        onPress={onClose}
      >
        <Text>{closeLabel}</Text>
      </Pressable>
    </View>
  );
};
