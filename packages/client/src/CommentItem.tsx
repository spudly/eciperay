import type {FC} from 'react';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Spacer} from '@spudly/ui/widgets/layout/Spacer';
import {TextAreaField} from '@spudly/ui/widgets/form/TextAreaField';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import {tokens} from '@spudly/ui/tokens/tokens';
import {LoadingScope, useLoadingScope} from '@spudly/ui/contexts/LoadingScope';
import {useVoice} from '@spudly/ui/voice/Voice';

import {platformAccessibilityProps} from './platformAccessibility.js';
/* eslint-disable max-lines -- single cohesive comment component (props, styles, render in one definition); splitting it would scatter one component across files (#902 T4) */

export type CommentItemProps = {
  /** The comment author's display name, rendered on the item's author line. */
  authorName: string;
  /**
   * The comment's text, rendered as the item's body (replaced by the inline
   * editor while `isEditing`).
   */
  body: string;
  /** The comment was written against an older version of the content. */
  isStale?: boolean;
  /** Accessible name for the stale marker (e.g. "Based on an older version"). */
  staleHintLabel?: string;
  /** The viewer may edit this comment (their own): shows Edit/Save/Cancel. */
  canEdit?: boolean;
  /** The viewer may delete this comment (author or content owner). */
  canDelete?: boolean;
  /**
   * This comment is being edited: the body renders as an inline editor holding
   * `editDraft`, with Save/Cancel actions.
   */
  isEditing?: boolean;
  /** Controlled draft text for the inline editor while editing. */
  editDraft?: string;
  /** A save of the edit is in flight: Save disables while it runs. */
  isUpdatePending?: boolean;
  /**
   * A delete of this comment is in flight: the delete action disables while it
   * runs.
   */
  isDeletePending?: boolean;
  /** Called with the draft text as the user edits it in the inline editor. */
  onEditDraftChange?: (value: string) => void;
  /**
   * Called when Edit is pressed; the caller puts this comment into editing
   * state.
   */
  onStartEdit?: () => void;
  /**
   * Called when Cancel is pressed in the editor; the caller leaves editing
   * state without saving.
   */
  onCancelEdit?: () => void;
  /** Called when Save is pressed in the editor; the caller persists `editDraft`. */
  onSaveEdit?: () => void;
  /** Called when Delete is pressed; the caller deletes this comment. */
  onDelete?: () => void;
  /**
   * Loading state (#278): the item renders text skeletons in place of its
   * author line and body, with no editor; its actions stay in place as inert
   * text skeletons (its ghost Buttons skeletonize as text) inside the loading
   * scope. An enclosing composite's LoadingScope can also put the item into
   * this state without prop-drilling.
   */
  loading?: boolean;
};

/**
 * One comment in a thread: author line (with a stale marker when the comment
 * predates the current version), the body — or an inline TextAreaField editor
 * while editing — and a row of small text actions. All state is the caller's:
 * the item renders the edit draft and pending flags it is given and reports
 * presses through the callbacks. Save disables while an update is pending or
 * the draft is blank. The actions render as ghost Buttons (#464, retiring
 * TextAction), so they are real buttons — keyboard-focusable and
 */

/*
 * Enter/Space-operable on web. The stale marker is a ⚠ glyph whose accessible
 * name is `staleHintLabel` (the design system has no icon set; the glyph is
 * decorative next to the author name and the label carries its meaning).
 */
export const CommentItem: FC<CommentItemProps> = ({
  authorName,
  body,
  isStale = false,
  staleHintLabel,
  canEdit = false,
  canDelete = false,
  isEditing = false,
  editDraft = '',
  isUpdatePending = false,
  isDeletePending = false,
  onEditDraftChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  loading = false,
}) => {
  const voice = useVoice();
  const showSkeleton = useLoadingScope(loading);
  const saveDisabled = isUpdatePending || !editDraft.trim();
  // The actions row is one row in both states: while loading it
  // renders inside the loading scope, where its ghost Buttons
  // render as inert text skeletons (Stephen on #551: a ghost
  // button has no fill to skeletonize, so its label becomes a
  // text bone) instead of dropping out.
  const editAction = canEdit ? (
            isEditing ? (
              <>
                <Button
                  ghost
                  size="sm"
                  disabled={saveDisabled}
                  onPress={() => {
                    onSaveEdit?.();
                  }}
                >
                  {voice.commentItem.saveLabel}
                </Button>
                <Button
                  ghost
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    onCancelEdit?.();
                  }}
                >
                  {voice.commentItem.cancelLabel}
                </Button>
              </>
            ) : (
              <Button
                ghost
                size="sm"
                onPress={() => {
                  onStartEdit?.();
                }}
              >
                {voice.commentItem.editLabel}
              </Button>
            )
  ) : null;

  const actionsRow =
    canEdit || canDelete ? (
      <Col>
        <Spacer y="s" />
        <Row gap="m">
          {editAction}
          {canDelete ? (
            <Button
              ghost
              size="sm"
              variant="danger"
              disabled={isDeletePending}
              onPress={() => {
                onDelete?.();
              }}
            >
              {voice.commentItem.deleteLabel}
            </Button>
          ) : null}
        </Row>
      </Col>
    ) : null;
  if (showSkeleton) {
    // Loading (#278): the same framed item, with structured
    // text skeletons at the author line's and body's size
    // standing in for both — no editor, the actions row's ghost
    // buttons as text skeletons, and the region marked busy.
    return (
      <Col>
        <LoadingScope active>
          <Col
            borderRadius="$radiusMd"
            backgroundColor={tokens.colors.gray.gray1}
            p="m"
            {...platformAccessibilityProps({accessibilityState: {busy: true}})}
          >
            <TextSkeleton
              size="sm"
              lines={1}
            />
            <Spacer y="xs" />
            {/* The body bone is ONE line: a fixed second line
                made every item taller than its loaded form, and
                the excess accumulated down the list, sliding
                everything below the comments off its loaded
                position (Stephen on #579). Wrapped bodies
                under-fill, as TextSkeleton's contract accepts —
                the mirrored composition is the single-line
                body. */}
            <TextSkeleton
              size="sm"
              lines={1}
            />
            {actionsRow}
          </Col>
        </LoadingScope>
        <Spacer y="m" />
      </Col>
    );
  }

  return (
    <Col>
      <Col
        borderRadius="$radiusMd"
        backgroundColor={tokens.colors.gray.gray1}
        p="m"
      >
        <Row
          middle
          gap="s"
        >
          <Text
            fontSize={tokens.typography.fontSize.sm}
            fontWeight={tokens.typography.fontWeight.medium}
            color={tokens.colors.gray.gray10}
          >
            {authorName}
          </Text>
          {isStale ? (
            <Text
              accessibilityLabel={staleHintLabel}
              fontSize={tokens.typography.fontSize.sm}
              color={tokens.colors.warning.warning7}
            >
              ⚠
            </Text>
          ) : null}
        </Row>
        <Spacer y="xs" />
        {isEditing ? (
          <Col>
            <TextAreaField
              value={editDraft}
              onChangeText={value => {
                onEditDraftChange?.(value);
              }}
            />
            <Spacer y="s" />
          </Col>
        ) : (
          <Text
            fontSize={tokens.typography.fontSize.sm}
            color={tokens.colors.gray.gray8}
          >
            {body}
          </Text>
        )}
        {actionsRow}
      </Col>
      <Spacer y="m" />
    </Col>
  );
};
