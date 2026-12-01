import type {I18n} from '@lingui/core';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import type {Dispatch, SetStateAction} from 'react';

import type {EciperayClient} from './createEciperayClient.js';

export const useRecipeCommentMutations = (args: {
  client: EciperayClient;
  recipeId: string;
  commentsQueryKey: readonly unknown[];
  surfaceMutationErrors: boolean;
  i18n: I18n;
  setDraft: Dispatch<SetStateAction<string>>;
  setEditingId: Dispatch<SetStateAction<string | null>>;
  setEditDraft: Dispatch<SetStateAction<string>>;
  setCommentError: Dispatch<SetStateAction<string | null>>;
}) => {
  const {
    client,
    recipeId,
    commentsQueryKey,
    surfaceMutationErrors,
    i18n,
    setDraft,
    setEditingId,
    setEditDraft,
    setCommentError,
  } = args;
  const queryClient = useQueryClient();

// Comment mutations surface rejections instead of failing silently
// (#418, web): the draft/edit text stays in place so nothing is
// lost, and the server's reason is shown through the view's error
// prop.
const showCommentError = (action: string) => (error: Error) => {
  if (!surfaceMutationErrors) {
    return;
  }
  setCommentError(
    `${action}: ${
      error instanceof Error
        ? error.message
        : i18n._({
            id: 'recipeDetail.pleaseTryAgain',
            message: 'Please try again.',
          })
    }`,
  );
};

const invalidateComments = () => {
  void queryClient.invalidateQueries({queryKey: commentsQueryKey});
};

const createMutation = useMutation({
  mutationFn: (body: string) =>
    client.recipes.createComment(recipeId, {body}),
  onSuccess: () => {
    setDraft('');
    setCommentError(null);
    invalidateComments();
  },
  onError: showCommentError(
    i18n._({
      id: 'recipeComments.couldNotPost',
      message: 'Could not post comment',
    }),
  ),
});

const updateMutation = useMutation({
  mutationFn: ({commentId, body}: {commentId: string; body: string}) =>
    client.recipes.updateComment(recipeId, commentId, {body}),
  onSuccess: () => {
    setEditingId(null);
    setEditDraft('');
    setCommentError(null);
    invalidateComments();
  },
  onError: showCommentError(
    i18n._({
      id: 'recipeComments.couldNotUpdate',
      message: 'Could not update comment',
    }),
  ),
});

const deleteMutation = useMutation({
  mutationFn: (commentId: string) =>
    client.recipes.deleteComment(recipeId, commentId),
  onSuccess: () => {
    setCommentError(null);
    invalidateComments();
  },
  onError: showCommentError(
    i18n._({
      id: 'recipeComments.couldNotDelete',
      message: 'Could not delete comment',
    }),
  ),
});
  return {createMutation, updateMutation, deleteMutation};
};
