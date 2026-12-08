import type {RecipeDetail, RecipeVisibility} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import type {Dispatch, SetStateAction} from 'react';

import type {EciperayClient} from './createEciperayClient.js';
import {invalidateRecipeQueries} from './invalidateRecipeQueries.js';
import {useAnalyticsLogger} from './useAnalyticsLogger.js';
import type {RecipeSharingPlatform} from './useRecipeSharingProps.js';

type UseRecipeSharingMutationsArgs = {
  client: EciperayClient;
  recipe: RecipeDetail;
  onActionMessage: (message: string) => void;
  platform: RecipeSharingPlatform;
  i18n: I18n;
  setActiveVisibility: Dispatch<SetStateAction<RecipeVisibility>>;
  setShareToken: Dispatch<SetStateAction<string | null>>;
  setPendingVisibility: Dispatch<SetStateAction<RecipeVisibility | null>>;
  setPublishingConsent: Dispatch<SetStateAction<boolean>>;
};

type RecipeSharingMutationHelpers = {
  tryAgain: () => string;
  invalidate: () => Promise<unknown>;
  logInvalidateFailure: (error: unknown) => void;
};

const createSharingMutationErrorHandler =
  (
    args: UseRecipeSharingMutationsArgs,
    helpers: RecipeSharingMutationHelpers,
  ) =>
  (error: Error) => {
    // A rejected sharing change must not stay selected as if it
    // had saved (#418): drop the pending selection so the
    // controls match the server's visibility again, and surface
    // the reason.
    args.setPendingVisibility(null);
    args.setPublishingConsent(false);
    args.onActionMessage(
      args.i18n._({
        id: 'recipeSharing.couldNotUpdate',
        message: 'Could not update sharing settings: {error}',
        values: {
          error: error instanceof Error ? error.message : helpers.tryAgain(),
        },
      }),
    );
  };

const useSharingMutation = (
  args: UseRecipeSharingMutationsArgs,
  helpers: RecipeSharingMutationHelpers,
) =>
  useMutation({
    mutationFn: (input: {
      visibility: RecipeVisibility;
      publishingConsent?: boolean;
    }) => args.client.recipes.patchSharing(args.recipe.id, input),
    onSuccess: result => {
      args.setActiveVisibility(result.visibility);
      if (result.shareToken) {
        args.setShareToken(result.shareToken);
      }
      args.setPendingVisibility(null);
      args.setPublishingConsent(false);
      helpers.invalidate().catch(helpers.logInvalidateFailure);
      args.onActionMessage(
        args.i18n._({
          id: 'recipeSharing.settingsUpdated',
          message: 'Sharing settings updated',
        }),
      );
    },
    ...(args.platform.surfaceMutationErrors
      ? {onError: createSharingMutationErrorHandler(args, helpers)}
      : {}),
  });

const createRotateMutationErrorHandler =
  (
    args: UseRecipeSharingMutationsArgs,
    helpers: RecipeSharingMutationHelpers,
  ) =>
  (error: Error) => {
    args.onActionMessage(
      args.i18n._({
        id: 'recipeSharing.couldNotRotate',
        message: 'Could not rotate the share link: {error}',
        values: {
          error: error instanceof Error ? error.message : helpers.tryAgain(),
        },
      }),
    );
  };

const useRotateShareTokenMutation = (
  args: UseRecipeSharingMutationsArgs,
  helpers: RecipeSharingMutationHelpers,
) =>
  useMutation({
    mutationFn: () => args.client.recipes.rotateShareToken(args.recipe.id),
    onSuccess: result => {
      if (result.shareToken) {
        args.setShareToken(result.shareToken);
      }
      helpers.invalidate().catch(helpers.logInvalidateFailure);
      args.onActionMessage(
        args.i18n._({
          id: 'recipeSharing.linkRotated',
          message: 'Share link rotated',
        }),
      );
    },
    ...(args.platform.surfaceMutationErrors
      ? {onError: createRotateMutationErrorHandler(args, helpers)}
      : {}),
  });

export const useRecipeSharingMutations = (
  args: UseRecipeSharingMutationsArgs,
) => {
  const queryClient = useQueryClient();
  const logger = useAnalyticsLogger();
  const helpers: RecipeSharingMutationHelpers = {
    tryAgain: () =>
      args.i18n._({
        id: 'recipeDetail.pleaseTryAgain',
        message: 'Please try again.',
      }),
    invalidate: () =>
      invalidateRecipeQueries(
        queryClient,
        args.recipe.id,
        args.recipe.versionId,
      ),
    logInvalidateFailure: (error: unknown) => {
      logger.warn('failed to refresh sharing state after a sharing change', {
        error: error instanceof Error ? error.message : String(error),
      });
    },
  };
  const sharingMutation = useSharingMutation(args, helpers);
  const rotateMutation = useRotateShareTokenMutation(args, helpers);
  return {sharingMutation, rotateMutation};
};
