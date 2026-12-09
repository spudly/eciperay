import type {I18n} from '@lingui/core';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import type {Dispatch, SetStateAction} from 'react';

import type {EciperayClient} from './createEciperayClient.js';
import {useAnalyticsLogger} from './useAnalyticsLogger.js';

type UseRecipeCommentMutationsArgs = {
  client: EciperayClient;
  recipeId: string;
  commentsQueryKey: readonly unknown[];
  surfaceMutationErrors: boolean;
  i18n: I18n;
  setDraft: Dispatch<SetStateAction<string>>;
  setEditingId: Dispatch<SetStateAction<string | null>>;
  setEditDraft: Dispatch<SetStateAction<string>>;
  setCommentError: Dispatch<SetStateAction<string | null>>;
};

type CommentMutationHelpers = {
  showCommentError: (action: string) => (error: Error) => void;
  invalidateComments: () => void;
};

// Comment mutations surface rejections instead of failing silently
// (#418, web): the draft/edit text stays in place so nothing is
// lost, and the server's reason is shown through the view's error
// prop.
const createShowCommentError =
  (args: UseRecipeCommentMutationsArgs) =>
  (action: string) =>
  (error: Error) => {
    if (!args.surfaceMutationErrors) {
      return;
    }
    args.setCommentError(
      `${action}: ${
        error instanceof Error
          ? error.message
          : args.i18n._({
              id: 'recipeDetail.pleaseTryAgain',
              message: 'Please try again.',
            })
      }`,
    );
  };

const useCreateCommentMutation = (
  args: UseRecipeCommentMutationsArgs,
  helpers: CommentMutationHelpers,
) =>
  useMutation({
    mutationFn: (body: string) =>
      args.client.recipes.createComment(args.recipeId, {body}),
    onSuccess: () => {
      args.setDraft('');
      args.setCommentError(null);
      helpers.invalidateComments();
    },
    onError: helpers.showCommentError(
      args.i18n._({
        id: 'recipeComments.couldNotPost',
        message: 'Could not post comment',
      }),
    ),
  });

const useUpdateCommentMutation = (
  args: UseRecipeCommentMutationsArgs,
  helpers: CommentMutationHelpers,
) =>
  useMutation({
    mutationFn: ({commentId, body}: {commentId: string; body: string}) =>
      args.client.recipes.updateComment(args.recipeId, commentId, {body}),
    onSuccess: () => {
      args.setEditingId(null);
      args.setEditDraft('');
      args.setCommentError(null);
      helpers.invalidateComments();
    },
    onError: helpers.showCommentError(
      args.i18n._({
        id: 'recipeComments.couldNotUpdate',
        message: 'Could not update comment',
      }),
    ),
  });

const useDeleteCommentMutation = (
  args: UseRecipeCommentMutationsArgs,
  helpers: CommentMutationHelpers,
) =>
  useMutation({
    mutationFn: (commentId: string) =>
      args.client.recipes.deleteComment(args.recipeId, commentId),
    onSuccess: () => {
      args.setCommentError(null);
      helpers.invalidateComments();
    },
    onError: helpers.showCommentError(
      args.i18n._({
        id: 'recipeComments.couldNotDelete',
        message: 'Could not delete comment',
      }),
    ),
  });

export const useRecipeCommentMutations = (
  args: UseRecipeCommentMutationsArgs,
) => {
  const queryClient = useQueryClient();
  const logger = useAnalyticsLogger();
  const helpers: CommentMutationHelpers = {
    showCommentError: createShowCommentError(args),
    invalidateComments: () => {
      queryClient
        .invalidateQueries({queryKey: args.commentsQueryKey})
        .catch((error: unknown) => {
          logger.warn('failed to refresh comments after a comment change', {
            error: error instanceof Error ? error.message : String(error),
          });
        });
    },
  };
  const createMutation = useCreateCommentMutation(args, helpers);
  const updateMutation = useUpdateCommentMutation(args, helpers);
  const deleteMutation = useDeleteCommentMutation(args, helpers);
  return {createMutation, updateMutation, deleteMutation};
};
