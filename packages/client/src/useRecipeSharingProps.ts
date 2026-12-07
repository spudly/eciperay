import type {RecipeDetail, RecipeVisibility} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import {useEffect, useState} from 'react';

import type {EciperayClient} from './createEciperayClient.js';
import {buildRecipeSharingProps} from './recipeSharingPropsBuilders.js';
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

const useRecipeSharingState = (recipe: RecipeDetail) => {
  const [pendingVisibility, setPendingVisibility] =
    useState<RecipeVisibility | null>(null);
  const [publishingConsent, setPublishingConsent] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [activeVisibility, setActiveVisibility] = useState(recipe.visibility);
  useEffect(() => {
    setActiveVisibility(recipe.visibility);
  }, [recipe.visibility]);
  return {
    pendingVisibility,
    setPendingVisibility,
    publishingConsent,
    setPublishingConsent,
    shareToken,
    setShareToken,
    activeVisibility,
    setActiveVisibility,
  };
};

export const useRecipeSharingProps = (
  client: EciperayClient,
  recipe: RecipeDetail,
  onActionMessage: (message: string) => void,
  platform: RecipeSharingPlatform,
): RecipeSharingViewProps => {
  const {i18n} = useLingui();
  const state = useRecipeSharingState(recipe);
  const mutations = useRecipeSharingMutations({
    client,
    recipe,
    onActionMessage,
    platform,
    i18n,
    setActiveVisibility: state.setActiveVisibility,
    setShareToken: state.setShareToken,
    setPendingVisibility: state.setPendingVisibility,
    setPublishingConsent: state.setPublishingConsent,
  });
  return buildRecipeSharingProps({
    i18n,
    recipe,
    onActionMessage,
    platform,
    state,
    mutations,
  });
};
