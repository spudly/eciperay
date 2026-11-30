import type {RecipeDetail, RecipeVisibility} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import {useEffect, useState} from 'react';

import type {EciperayClient} from './createEciperayClient.js';
import {
  buildRecipePermalink,
  requiresPublishingConsent,
} from './recipeVisibility.js';
import {buildVisibilityOptions} from './recipeSharingLabels.js';
import {buildPendingSharingProps} from './recipeSharingPendingProps.js';
import type {RecipeSharingViewProps} from './ui/recipeDetailViewComponents.js';
import {useRecipeSharingMutations} from './useRecipeSharingMutations.js';

/**
 * The platform edges of the sharing hook, supplied by each host: the
 * base the permalinks compose from (the web page's origin on web,
 * WEB_APP_BASE_URL in the app), how a URL is handed to the user (the
 * clipboard on web, RN's Share sheet in the app), the already-localized
 * labels for that action, and whether sharing/copy outcomes surface
 * through the action message (web) or stay silent (app).
 */
export type RecipeSharingPlatform = {
  baseUrl: string;
  shareUrl: (url: string) => void;
  copyShareLinkLabel: string;
  copyPermalinkLabel: string;
  notifyOnShare?: boolean;
  surfaceMutationErrors?: boolean;
};

/**
 * The recipe sharing/visibility panel's host logic, shared by both
 * hosts since #676 (B7 T1, eciperay#552; #438 Part 3 in the app): the
 * pending-selection state, the publishing-consent flow, the share-token
 * state, and the two mutations live here, and the panel crosses into
 * RecipeDetailPage as its `sharing` data prop (RecipeSharingView's
 * view-model). The typed client is passed in by the host; share
 * execution stays at the host's edge (see RecipeSharingPlatform).
 *
 * The conditional composition is preserved by passing each block only
 * when the old panel rendered it: Save crosses only while a changed
 * selection is pending, the consent block only while the pending
 * transition requires consent, the share-link block only for unlisted
 * recipes, and the permalink block only for public ones. The consent
 * gate itself (Save disabled until consent is checked) is the view's
 * presentation of `consentRequired`, and the hook's own onSave
 * re-checks it. One presentation delta rides with the view: the
 * share-link block carries the view's hint line ("Anyone with this
 * link can view this recipe.") above its actions.
 *
 * With `surfaceMutationErrors` (web), a rejected sharing change drops
 * its pending selection so the controls match the server's visibility
 * again (#418) and rejected mutations surface through the action
 * message; without it (app) mutation failures stay silent, as the
 * app's panel behaved.
 */
export const useRecipeSharingProps = (
  client: EciperayClient,
  recipe: RecipeDetail,
  onActionMessage: (message: string) => void,
  platform: RecipeSharingPlatform,
): RecipeSharingViewProps => {
  const {i18n} = useLingui();
  const [pendingVisibility, setPendingVisibility] =
    useState<RecipeVisibility | null>(null);
  const [publishingConsent, setPublishingConsent] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [activeVisibility, setActiveVisibility] = useState(recipe.visibility);

  useEffect(() => {
    setActiveVisibility(recipe.visibility);
  }, [recipe.visibility]);

  const {sharingMutation, rotateMutation} = useRecipeSharingMutations({
    client,
    recipe,
    onActionMessage,
    platform,
    i18n,
    setActiveVisibility,
    setShareToken,
    setPendingVisibility,
    setPublishingConsent,
  });

  const permalink = buildRecipePermalink(platform.baseUrl, recipe);
  const shareUrl =
    activeVisibility === 'unlisted' && shareToken
      ? buildRecipePermalink(platform.baseUrl, recipe, shareToken)
      : activeVisibility === 'public'
        ? permalink
        : null;

  const consentRequired =
    pendingVisibility !== null &&
    requiresPublishingConsent(recipe.visibility, pendingVisibility);

  return {
    options: buildVisibilityOptions(i18n),
    value: pendingVisibility ?? recipe.visibility,
    onValueChange: (value: string) => {
      setPendingVisibility(value as RecipeVisibility);
    },
    pending: sharingMutation.isPending,
    publicWarning:
      pendingVisibility === 'public'
        ? i18n._({
            id: 'recipeSharing.publicWarning',
            message:
              "Heads up — once public, anyone can view this recipe, and once it's past the idea stage, anyone browsing Eciperay can discover it.",
          })
        : null,
    ...buildPendingSharingProps({
      i18n,
      consentRequired,
      publishingConsent,
      setPublishingConsent,
      pendingVisibility,
      recipeVisibility: recipe.visibility,
      sharingMutation,
    }),
    ...(activeVisibility === 'unlisted'
      ? {
          shareLinkUrl: shareUrl,
          onRotateShareLink: () => {
            rotateMutation.mutate();
          },
          rotateShareLinkLabel: shareToken
            ? i18n._({
                id: 'recipeSharing.rotateLabel',
                message: 'Rotate share link',
              })
            : i18n._({
                id: 'recipeSharing.generateLabel',
                message: 'Generate share link',
              }),
          shareLinkPending: rotateMutation.isPending,
          ...(shareUrl
            ? {
                onCopyShareLink: () => {
                  platform.shareUrl(shareUrl);
                  if (platform.notifyOnShare) {
                    onActionMessage(
                      i18n._({
                        id: 'recipeSharing.linkCopied',
                        message: 'Share link copied',
                      }),
                    );
                  }
                },
                copyShareLinkLabel: platform.copyShareLinkLabel,
              }
            : {}),
        }
      : {}),
    ...(activeVisibility === 'public'
      ? {
          permalinkLabel: i18n._({
            id: 'recipeSharing.permalinkLabel',
            message: 'Public permalink',
          }),
          permalinkUrl: permalink,
          onCopyPermalink: () => {
            platform.shareUrl(permalink);
            if (platform.notifyOnShare) {
              onActionMessage(
                i18n._({
                  id: 'recipeSharing.permalinkCopied',
                  message: 'Permalink copied',
                }),
              );
            }
          },
          copyPermalinkLabel: platform.copyPermalinkLabel,
        }
      : {}),
  };
};
