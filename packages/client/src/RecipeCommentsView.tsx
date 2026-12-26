/* eslint-disable max-lines -- single cohesive view component (props, composer, and list render in one definition); splitting it would scatter one component across files (#902 T4) */
import type {FC} from 'react';
import {LoadingScope, useLoadingScope} from '@spudly/ui/contexts/LoadingScope';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Card} from '@spudly/ui/widgets/layout/Card';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextAreaField} from '@spudly/ui/widgets/form/TextAreaField';
import {useVoice} from '@spudly/ui/voice/Voice';

import {CommentItem} from './CommentItem.js';

type RecipeCommentsViewComment = {
  id: string;
  authorName: string;
  body: string;
  /** The comment was written against an older version of the content. */
  isStale?: boolean;
  /** The viewer may edit this comment (their own). */
  canEdit?: boolean;
  /** The viewer may delete this comment (author or content owner). */
  canDelete?: boolean;
};

export type RecipeCommentsViewProps = {
  /**
   * The recipe's comments to render, in display order; each is forwarded to a
   * CommentItem with its edit/delete capabilities.
   */
  comments: RecipeCommentsViewComment[];
  /**
   * The comments query is in flight: the card renders skeleton CommentItems —
   * one per real comment when comments are known, or exactly 3 dummy items when
   * the list is not known yet. The title and the composer render as usual. An
   * enclosing composite's LoadingScope can also put the view into this state
   * without prop-drilling.
   */
  loading?: boolean;
  /**
   * The comments query failed: the card renders this message instead of the
   * empty state.
   */
  error?: string | null;
  /**
   * Section heading. Defaults to the voice object's recipeCommentsView title
   * (#539).
   */
  title?: string;
  /**
   * Shown when the list is empty and not loading. Defaults to the voice
   * object's recipeCommentsView emptyMessage (#539).
   */
  emptyMessage?: string;
  /** Accessible name for a stale comment's marker. */
  staleHintLabel?: string;
  /** The comment currently being edited, if any. */
  editingCommentId?: string | null;
  /**
   * Controlled draft text for the comment currently being edited
   * (`editingCommentId`).
   */
  editDraft?: string;
  /**
   * A save of the edited comment is in flight: the item's Save action disables
   * while it runs.
   */
  isUpdatePending?: boolean;
  /**
   * A delete of a comment is in flight: the item's delete action disables while
   * it runs.
   */
  isDeletePending?: boolean;
  /** Called with the draft text as the user edits the comment being edited. */
  onEditDraftChange?: (value: string) => void;
  /**
   * Called with the comment's id when its Edit action is pressed; the caller
   * marks it as the comment being edited.
   */
  onStartEdit?: (commentId: string) => void;
  /**
   * Called when editing is cancelled; the caller clears the editing state
   * without saving.
   */
  onCancelEdit?: () => void;
  /**
   * Called with the comment's id when its Save action is pressed; the caller
   * persists `editDraft` for that comment.
   */
  onSaveEdit?: (commentId: string) => void;
  /**
   * Called with the comment's id when its Delete action is pressed; the caller
   * deletes that comment.
   */
  onDeleteComment?: (commentId: string) => void;
  /**
   * The composer. It renders only when `onPost` is provided (the host passes it
   * for signed-in viewers); the draft is controlled.
   */
  draft?: string;
  /** Called with the new-comment composer's text as the user types. */
  onDraftChange?: (value: string) => void;
  /**
   * Called when the composer's Post action is pressed; the host posts the
   * current draft. The composer renders only when this is provided.
   */
  onPost?: () => void;
  /**
   * Posting the new comment is in flight: the composer's Post action disables
   * while it runs.
   */
  isPostPending?: boolean;
  /** Defaults to the voice object's recipeCommentsView composerLabel (#539). */
  composerLabel?: string;
  /**
   * Defaults to the voice object's recipeCommentsView composerPlaceholder
   * (#539).
   */
  composerPlaceholder?: string;
  /** Defaults to the voice object's recipeCommentsView postLabel (#539). */
  postLabel?: string;
};

// The dummy items for a comment-less loading view (#278):
// exactly 3 placeholder items, from a frozen module-level
// constant with stable keys — never generated per render.
// Their author/body values never render (a loading
// CommentItem renders bones only).
const LOADING_COMMENTS: RecipeCommentsViewComment[] = [
  {id: 'loading-1', authorName: 'Author', body: 'Comment'},
  {id: 'loading-2', authorName: 'Author', body: 'Comment'},
  {id: 'loading-3', authorName: 'Author', body: 'Comment'},
];

/**
 * RecipeCommentsView (#438 Part 3): the recipe comments section as a view — a
 * bordered Card holding the CommentItem list and the signed-in composer,
 * composed from the shared widgets so hosts no longer import Card / CommentItem
 * / Button to build the section themselves (the eciperay audit's coverage
 * disposition for those specifiers).
 *
 * All state stays with the caller, as with the host section this ports: the
 */

/*
 * comments cross as view-models, the edit session (which comment, its draft,
 * the pending flags) is the caller's, and every intent reports the comment's
 * id. The composer renders only when `onPost` is provided; posting disables
 * while a post is pending or the draft is blank.
 */
export const RecipeCommentsView: FC<RecipeCommentsViewProps> = ({
  comments,
  loading = false,
  error,
  title: titleProp,
  emptyMessage: emptyMessageProp,
  staleHintLabel,
  editingCommentId,
  editDraft = '',
  isUpdatePending = false,
  isDeletePending = false,
  onEditDraftChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDeleteComment,
  draft = '',
  onDraftChange,
  onPost,
  isPostPending = false,
  composerLabel: composerLabelProp,
  composerPlaceholder: composerPlaceholderProp,
  postLabel: postLabelProp,
}) => {
  const voice = useVoice();
  const title = titleProp ?? voice.recipeCommentsView.title;
  const emptyMessage =
    emptyMessageProp ?? voice.recipeCommentsView.emptyMessage;
  const composerLabel =
    composerLabelProp ?? voice.recipeCommentsView.composerLabel;
  const composerPlaceholder =
    composerPlaceholderProp ?? voice.recipeCommentsView.composerPlaceholder;
  const postLabel = postLabelProp ?? voice.recipeCommentsView.postLabel;
  const showSkeleton = useLoadingScope(loading);
  const emptyOrList = comments.length === 0 ? (
          <Text variant="muted">{emptyMessage}</Text>
  ) : (
          comments.map(comment => (
            <CommentItem
              key={comment.id}
              authorName={comment.authorName}
              body={comment.body}
              isStale={comment.isStale ?? false}
              {...(staleHintLabel ? {staleHintLabel} : {})}
              canEdit={comment.canEdit ?? false}
              canDelete={comment.canDelete ?? false}
              isEditing={editingCommentId === comment.id}
              editDraft={editDraft}
              isUpdatePending={isUpdatePending}
              isDeletePending={isDeletePending}
              {...(onEditDraftChange ? {onEditDraftChange} : {})}
              onStartEdit={() => onStartEdit?.(comment.id)}
              {...(onCancelEdit ? {onCancelEdit} : {})}
              onSaveEdit={() => onSaveEdit?.(comment.id)}
              onDelete={() => onDeleteComment?.(comment.id)}
            />
          ))
  );

  return (
    <Card variant="bordered">
      <Col gap="m">
        <Text variant="subheading">{title}</Text>
        {showSkeleton ? (
          // Loading (#278): skeleton CommentItems mirroring
          // the loaded list — one per real comment (keeping
          // its edit/delete flags so its ghost actions
          // skeletonize in place), or exactly 3 dummy items
          // when the list is not known yet. The items render
          // as siblings of the title in the same stack, the
          // way loaded comments do.
          <LoadingScope active>
            {(comments.length > 0 ? comments : LOADING_COMMENTS).map(
              comment => (
                <CommentItem
                  key={comment.id}
                  authorName={comment.authorName}
                  body={comment.body}
                  canEdit={comment.canEdit ?? false}
                  canDelete={comment.canDelete ?? false}
                  loading
                />
              ),
            )}
          </LoadingScope>
        ) : error ? (
          <Alert
            severity="error"
            message={error}
          />
        ) : emptyOrList}
        {onPost ? (
          <Col gap="s">
            <TextAreaField
              label={composerLabel}
              value={draft}
              {...(onDraftChange ? {onChangeText: onDraftChange} : {})}
              placeholder={composerPlaceholder}
              numberOfLines={3}
            />
            <Row right>
              <Button
                variant="primary"
                size="sm"
                disabled={isPostPending || draft.trim().length === 0}
                onPress={onPost}
              >
                {postLabel}
              </Button>
            </Row>
          </Col>
        ) : null}
      </Col>
    </Card>
  );
};
