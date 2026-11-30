import type {RecipeDetail, RecipeVisibility} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import type {Dispatch, SetStateAction} from 'react';

import type {EciperayClient} from './createEciperayClient.js';
import {invalidateRecipeQueries} from './invalidateRecipeQueries.js';
import type {RecipeSharingPlatform} from './useRecipeSharingProps.js';

export const useRecipeSharingMutations = (args: {
  client: EciperayClient;
  recipe: RecipeDetail;
  onActionMessage: (message: string) => void;
  platform: RecipeSharingPlatform;
  i18n: I18n;
  setActiveVisibility: Dispatch<SetStateAction<RecipeVisibility>>;
  setShareToken: Dispatch<SetStateAction<string | null>>;
  setPendingVisibility: Dispatch<SetStateAction<RecipeVisibility | null>>;
  setPublishingConsent: Dispatch<SetStateAction<boolean>>;
}) => {
  const {
    client,
    recipe,
    onActionMessage,
    platform,
    i18n,
    setActiveVisibility,
    setShareToken,
    setPendingVisibility,
    setPublishingConsent,
  } = args;
  const queryClient = useQueryClient();
  const tryAgain = () =>
    i18n._({id: 'recipeDetail.pleaseTryAgain', message: 'Please try again.'});

  const invalidate = () =>
    invalidateRecipeQueries(queryClient, recipe.id, recipe.versionId);

const sharingMutation = useMutation({
  mutationFn: (input: {
    visibility: RecipeVisibility;
    publishingConsent?: boolean;
  }) => client.recipes.patchSharing(recipe.id, input),
  onSuccess: result => {
    setActiveVisibility(result.visibility);
    if (result.shareToken) {
      setShareToken(result.shareToken);
    }
    setPendingVisibility(null);
    setPublishingConsent(false);
    void invalidate();
    onActionMessage(
      i18n._({
        id: 'recipeSharing.settingsUpdated',
        message: 'Sharing settings updated',
      }),
    );
  },
  ...(platform.surfaceMutationErrors
    ? {
        onError: (error: Error) => {
          // A rejected sharing change must not stay selected as if it
          // had saved (#418): drop the pending selection so the
          // controls match the server's visibility again, and surface
          // the reason.
          setPendingVisibility(null);
          setPublishingConsent(false);
          onActionMessage(
            i18n._({
              id: 'recipeSharing.couldNotUpdate',
              message: 'Could not update sharing settings: {error}',
              values: {
                error: error instanceof Error ? error.message : tryAgain(),
              },
            }),
          );
        },
      }
    : {}),
});

const rotateMutation = useMutation({
  mutationFn: () => client.recipes.rotateShareToken(recipe.id),
  onSuccess: result => {
    if (result.shareToken) {
      setShareToken(result.shareToken);
    }
    void invalidate();
    onActionMessage(
      i18n._({
        id: 'recipeSharing.linkRotated',
        message: 'Share link rotated',
      }),
    );
  },
  ...(platform.surfaceMutationErrors
    ? {
        onError: (error: Error) => {
          onActionMessage(
            i18n._({
              id: 'recipeSharing.couldNotRotate',
              message: 'Could not rotate the share link: {error}',
              values: {
                error: error instanceof Error ? error.message : tryAgain(),
              },
            }),
          );
        },
      }
    : {}),
});

  return {sharingMutation, rotateMutation};
};
