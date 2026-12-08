import type {RecipeComment} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import type {Dispatch, SetStateAction} from 'react';

import type {useRecipeCommentMutations} from './useRecipeCommentMutations.js';
import type {
  RecipeCommentsViewProps,
  RecipeDetailPageCommentsProps,
} from './ui/recipeDetailViewComponents.js';

export type RecipeCommentsPropsArgs = {
  i18n: I18n;
  currentUserId: string | undefined;
  ownerUserId: string | undefined;
  state: {
    draft: string;
    setDraft: Dispatch<SetStateAction<string>>;
    editingId: string | null;
    setEditingId: Dispatch<SetStateAction<string | null>>;
    editDraft: string;
    setEditDraft: Dispatch<SetStateAction<string>>;
    commentError: string | null;
  };
  query: {comments: RecipeComment[]; isLoading: boolean; error: Error | null};
  mutations: ReturnType<typeof useRecipeCommentMutations>;
};

const mapRecipeComment = (
  args: RecipeCommentsPropsArgs,
  comment: RecipeComment,
) => ({
  id: comment.id,
  authorName:
    comment.authorDisplayName?.trim() ??
    args.i18n._({id: 'recipeComments.anonymousAuthor', message: 'Anonymous'}),
  body: comment.body,
  isStale: comment.isStale,
  canEdit: comment.authorUserId === args.currentUserId,
  // A signed-out viewer has no id: without the guard, the public
  // page's omitted ownerUserId (undefined) would equal the viewer's
  // undefined id and grant delete eligibility on every comment.
  canDelete:
    args.currentUserId !== undefined &&
    (comment.authorUserId === args.currentUserId ||
      args.ownerUserId === args.currentUserId),
});

const buildCommentListProps = (args: RecipeCommentsPropsArgs) => ({
  comments: args.query.comments.map(comment => mapRecipeComment(args, comment)),
  loading: args.query.isLoading,
  error:
    args.state.commentError ??
    (args.query.error
      ? args.i18n._({
          id: 'recipeComments.loadError',
          message: "Couldn't load comments.",
        })
      : null),
  staleHintLabel: args.i18n._({
    id: 'recipeComments.staleHint',
    message:
      'This comment dates from an earlier version — the recipe may have evolved since.',
  }),
});

const buildCommentEditProps = (args: RecipeCommentsPropsArgs) => ({
  editingCommentId: args.state.editingId,
  editDraft: args.state.editDraft,
  isUpdatePending: args.mutations.updateMutation.isPending,
  isDeletePending: args.mutations.deleteMutation.isPending,
  onEditDraftChange: args.state.setEditDraft,
  onStartEdit: (commentId: string) => {
    const comment = args.query.comments.find(item => item.id === commentId);
    if (!comment) {
      return;
    }
    args.state.setEditingId(comment.id);
    args.state.setEditDraft(comment.body);
  },
  onCancelEdit: () => {
    args.state.setEditingId(null);
    args.state.setEditDraft('');
  },
  onSaveEdit: (commentId: string) => {
    args.mutations.updateMutation.mutate({
      commentId,
      body: args.state.editDraft.trim(),
    });
  },
  onDeleteComment: (commentId: string) => {
    args.mutations.deleteMutation.mutate(commentId);
  },
});

const buildCommentComposerProps = (args: RecipeCommentsPropsArgs) => ({
  ...(args.currentUserId
    ? {
        draft: args.state.draft,
        onDraftChange: args.state.setDraft,
        onPost: () => {
          args.mutations.createMutation.mutate(args.state.draft.trim());
        },
        isPostPending: args.mutations.createMutation.isPending,
        composerPlaceholder: args.i18n._({
          id: 'recipeComments.composerPlaceholder',
          message: 'Add a comment',
        }),
      }
    : {}),
});

export const buildRecipeCommentsProps = (
  args: RecipeCommentsPropsArgs,
): RecipeCommentsViewProps => ({
  ...buildCommentListProps(args),
  ...buildCommentEditProps(args),
  ...buildCommentComposerProps(args),
});

/**
 * The page-shaped comments props for RecipeDetailPage (#869, DS
 * #1067): strips the composer members (and the empty message) from
 * the hook's full view-model. The design-system page spreads its
 * `comments` prop straight into RecipeCommentsView, which renders
 * its composer whenever `onPost` is present — passing the hook's
 * props through untouched would keep the standalone comment form
 * alive on the detail page. The hook keeps owning the composer
 * state and mutations for its other consumers; the detail hosts
 * pass the section through this stripper.
 */
export const toRecipeDetailPageCommentsProps = (
  props: RecipeCommentsViewProps,
): RecipeDetailPageCommentsProps => {
  const {
    draft: _draft,
    onDraftChange: _onDraftChange,
    onPost: _onPost,
    isPostPending: _isPostPending,
    composerLabel: _composerLabel,
    composerPlaceholder: _composerPlaceholder,
    postLabel: _postLabel,
    emptyMessage: _emptyMessage,
    ...pageProps
  } = props;
  return pageProps;
};
