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
 * Recipe sharing/visibility panel host logic, shared since #676:
 * pending-selection, publishing-consent, share-token state and mutations
 * live here; the panel crosses into RecipeDetailPage as `sharing`. Each
 * block is passed only when the old panel rendered it (Save while a
 * change is pending, consent while required, share-link for unlisted,
 * permalink for public). With `surfaceMutationErrors` (web) a rejected
 * change drops its pending selection and surfaces the error (#418);
 * without it (app) failures stay silent.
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
