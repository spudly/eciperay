import {
  Row,
  Col,
  Spacer,
  BoxSkeleton,
  Button,
  Text,
  TextSkeleton,
} from '@spudly/ui/widgets';
import {tokens} from '@spudly/ui/tokens';
import {LoadingScope, useLoadingScope} from '@spudly/ui/contexts';

import {platformAccessibilityProps} from './platformAccessibility.js';
export type LogEntryCardProps = {
  /** The entry's header label (e.g. its date, pre-composed by the caller). */
  dateLabel: string;
  /**
   * Loading state (#278): the card renders skeletons in place of its header,
   * notes, and rating (a box bone where the stars sit); its delete action stays
   * in place as an inert rectangle skeleton inside the loading scope. An
   * enclosing composite's LoadingScope can also put the card into this state
   * without prop-drilling.
   */
  loading?: boolean;
  /** Optional star rating (1–5), rendered as filled stars in the header. */
  starRating?: number;
  /** Optional notes body. */
  notes?: string;
  /**
   * Delete callback, with its accessible name — entry-specific (position +
   * date), so screen-reader button lists do not show several identical
   * "Delete" entries. The label is required with the callback in spirit: a
   * delete action without an entry-specific name is indistinguishable from
   * its siblings. (The DS source modeled this as a discriminated union; the
   * host's TS7 JSX checking cannot narrow the conditional spreads
   * RecipeDetailPage passes, so the host copy declares the pair as plain
   * optionals — the runtime contract is unchanged.)
   */
  onDeletePress?: () => void;
  deleteAccessibilityLabel?: string;
}; its delete action stays
   * in place as an inert rectangle skeleton inside the loading scope. An
   * enclosing composite's LoadingScope can also put the card into this state
   * without prop-drilling.
   */
  loading?: boolean;
  /** Optional star rating (1–5), rendered as filled stars in the header. */
  starRating?: number;
  /** Optional notes body. */
  notes?: string;
} & (
  | {
      /**
       * Delete callback, with its accessible name — entry-specific (position +
       * date), so screen-reader button lists do not show several identical
       * "Delete" entries. The label is required with the callback: a delete
       * action without an entry-specific name is indistinguishable from its
       * siblings.
       */
      onDeletePress: () => void;
      deleteAccessibilityLabel: string;
    }
  | {
      /**
       * No delete callback: the card renders no delete action — entry data
       * alone exposes no dead button.
       */
      onDeletePress?: undefined;
      deleteAccessibilityLabel?: undefined;
    }
);

/**
 * A log entry card (#119): a dated header with an optional star rating, an
 * optional notes body, and an optional delete action — the entry shape of cook
 * logs, visit logs, and journal histories (extracted from RecipeDetailPage's
 * cook history). The card owns its frame (recessed fill, hairline border) and
 * internal rhythm; its separation from sibling entries is the parent stack's.
 * All content is caller-supplied, so the card serves any app's logs.
 */
export function LogEntryCard({
  dateLabel,
  starRating,
  notes,
  onDeletePress,
  deleteAccessibilityLabel,
  loading = false,
}: LogEntryCardProps) {
  const showSkeleton = useLoadingScope(loading);
  // The delete slot is one slot in both states: while loading
  // it renders inside the loading scope, where the Button
  // renders as an inert rectangle skeleton at its normal
  // geometry (Stephen on #551) instead of dropping out.
  const deleteAction = onDeletePress ? (
    <Col>
      <Spacer y="s" />
      <Row>
        <Button
          variant="secondary"
          size="sm"
          tone="danger"
          {...(deleteAccessibilityLabel
            ? {accessibilityLabel: deleteAccessibilityLabel}
            : {})}
          onPress={onDeletePress}
        >
          Delete
        </Button>
      </Row>
    </Col>
  ) : null;
  if (showSkeleton) {
    // Loading (#278): the same framed card, its skeleton branch
    // mirroring the loaded structure exactly — the header row
    // with a date bone at the date's size in a fixed-width slot
    // and a box bone where the star rating sits, the notes line
    // at its size when present, then the delete action as a
    // rectangle skeleton — and the region marked busy.
    return (
      <LoadingScope active>
        <Col
          borderRadius="$radiusMd"
          borderWidth={1}
          borderColor={tokens.colors.gray.gray2}
          backgroundColor={tokens.colors.gray.gray1}
          p="l"
          {...platformAccessibilityProps({accessibilityState: {busy: true}})}
        >
          <Row
            middle
            between
            gap="s"
          >
            <Col width={104}>
              <TextSkeleton
                size="sm"
                lines={1}
              />
            </Col>
            {starRating ? (
              <BoxSkeleton
                width={72}
                height={12}
              />
            ) : null}
          </Row>
          <Spacer y="xs" />
          {notes ? (
            <TextSkeleton
              size="sm"
              lines={1}
            />
          ) : null}
          {deleteAction}
        </Col>
      </LoadingScope>
    );
  }
  return (
    <Col
      borderRadius="$radiusMd"
      borderWidth={1}
      borderColor={tokens.colors.gray.gray2}
      backgroundColor={tokens.colors.gray.gray1}
      p="l"
    >
      <Row
        middle
        between
        gap="s"
      >
        <Text
          fontSize={tokens.typography.fontSize.sm}
          fontWeight={tokens.typography.fontWeight.medium}
          color={tokens.colors.gray.gray10}
        >
          {dateLabel}
        </Text>
        {starRating ? (
          <Text
            accessibilityLabel={`${starRating} stars`}
            color={tokens.colors.gray.gray10}
          >
            {'★'.repeat(starRating)}
          </Text>
        ) : null}
      </Row>
      <Spacer y="xs" />
      {notes ? (
        <Text
          fontSize={tokens.typography.fontSize.sm}
          color={tokens.colors.gray.gray8}
        >
          {notes}
        </Text>
      ) : null}
      {deleteAction}
    </Col>
  );
}
