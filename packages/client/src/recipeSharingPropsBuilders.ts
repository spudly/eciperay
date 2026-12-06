import type {RecipeDetail, RecipeVisibility} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import type {Dispatch, SetStateAction} from 'react';

import {
  buildRecipePermalink,
  requiresPublishingConsent,
} from './recipeVisibility.js';
import {buildVisibilityOptions} from './recipeSharingLabels.js';
import {buildPendingSharingProps} from './recipeSharingPendingProps.js';
import type {RecipeSharingViewProps} from './ui/recipeDetailViewComponents.js';
import type {useRecipeSharingMutations} from './useRecipeSharingMutations.js';
import type {RecipeSharingPlatform} from './useRecipeSharingProps.js';

export type RecipeSharingState = {
  pendingVisibility: RecipeVisibility | null;
  setPendingVisibility: Dispatch<SetStateAction<RecipeVisibility | null>>;
  publishingConsent: boolean;
  setPublishingConsent: Dispatch<SetStateAction<boolean>>;
  shareToken: string | null;
  activeVisibility: RecipeVisibility;
};

export type RecipeSharingPropsArgs = {
  i18n: I18n;
  recipe: RecipeDetail;
  onActionMessage: (message: string) => void;
  platform: RecipeSharingPlatform;
  state: RecipeSharingState;
  mutations: ReturnType<typeof useRecipeSharingMutations>;
};

const buildSharingSelectionProps = (
  args: RecipeSharingPropsArgs,
  consentRequired: boolean,
) => ({
  options: buildVisibilityOptions(args.i18n),
  value: args.state.pendingVisibility ?? args.recipe.visibility,
  onValueChange: (value: string) => {
    args.state.setPendingVisibility(value as RecipeVisibility);
  },
  pending: args.mutations.sharingMutation.isPending,
  publicWarning:
    args.state.pendingVisibility === 'public'
      ? args.i18n._({
          id: 'recipeSharing.publicWarning',
          message:
            "Heads up — once public, anyone can view this recipe, and once it's past the idea stage, anyone browsing Eciperay can discover it.",
        })
      : null,
  ...buildPendingSharingProps({
    i18n: args.i18n,
    consentRequired,
    publishingConsent: args.state.publishingConsent,
    setPublishingConsent: args.state.setPublishingConsent,
    pendingVisibility: args.state.pendingVisibility,
    recipeVisibility: args.recipe.visibility,
    sharingMutation: args.mutations.sharingMutation,
  }),
});

const getRotateShareLinkLabel = (i18n: I18n, shareToken: string | null) =>
  shareToken
    ? i18n._({id: 'recipeSharing.rotateLabel', message: 'Rotate share link'})
    : i18n._({
        id: 'recipeSharing.generateLabel',
        message: 'Generate share link',
      });

const createCopyHandler =
  (
    args: RecipeSharingPropsArgs,
    url: string,
    descriptor: {id: string; message: string},
  ) =>
  () => {
    args.platform.shareUrl(url);
    if (args.platform.notifyOnShare) {
      args.onActionMessage(args.i18n._(descriptor));
    }
  };

const buildShareLinkProps = (
  args: RecipeSharingPropsArgs,
  shareUrl: string | null,
) => ({
  ...(args.state.activeVisibility === 'unlisted'
    ? {
        shareLinkUrl: shareUrl,
        onRotateShareLink: () => {
          args.mutations.rotateMutation.mutate();
        },
        rotateShareLinkLabel: getRotateShareLinkLabel(
          args.i18n,
          args.state.shareToken,
        ),
        shareLinkPending: args.mutations.rotateMutation.isPending,
        ...(shareUrl
          ? {
              onCopyShareLink: createCopyHandler(args, shareUrl, {
                id: 'recipeSharing.linkCopied',
                message: 'Share link copied',
              }),
              copyShareLinkLabel: args.platform.copyShareLinkLabel,
            }
          : {}),
      }
    : {}),
});

const buildPermalinkProps = (
  args: RecipeSharingPropsArgs,
  permalink: string,
) => ({
  ...(args.state.activeVisibility === 'public'
    ? {
        permalinkLabel: args.i18n._({
          id: 'recipeSharing.permalinkLabel',
          message: 'Public permalink',
        }),
        permalinkUrl: permalink,
        onCopyPermalink: createCopyHandler(args, permalink, {
          id: 'recipeSharing.permalinkCopied',
          message: 'Permalink copied',
        }),
        copyPermalinkLabel: args.platform.copyPermalinkLabel,
      }
    : {}),
});

export const buildRecipeSharingProps = (
  args: RecipeSharingPropsArgs,
): RecipeSharingViewProps => {
  const permalink = buildRecipePermalink(args.platform.baseUrl, args.recipe);
  const shareUrl =
    args.state.activeVisibility === 'unlisted' && args.state.shareToken
      ? buildRecipePermalink(
          args.platform.baseUrl,
          args.recipe,
          args.state.shareToken,
        )
      : args.state.activeVisibility === 'public'
        ? permalink
        : null;
  const consentRequired =
    args.state.pendingVisibility !== null &&
    requiresPublishingConsent(
      args.recipe.visibility,
      args.state.pendingVisibility,
    );
  return {
    ...buildSharingSelectionProps(args, consentRequired),
    ...buildShareLinkProps(args, shareUrl),
    ...buildPermalinkProps(args, permalink),
  };
};
