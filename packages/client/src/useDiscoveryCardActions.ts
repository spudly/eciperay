import {useMutation, useQueryClient} from '@tanstack/react-query';

import type {EciperayClient} from './createEciperayClient.js';
import {
  buildDiscoveryCardActions,
  createActionHandlers,
  type ActionHandlers,
  type DiscoveryActionItem,
  type DiscoveryCardActionData,
  type DiscoveryCardActionLabels,
  type DiscoveryCardMutations,
  type DiscoveryMutation,
} from './discoveryCardActionBuilders.js';
import {
  invalidateDiscoveryQueries,
  invalidateDiscoveryQuery,
} from './invalidateDiscoveryQueries.js';
import {queryKeys} from './queryKeys.js';
import {useAnalyticsLogger} from './useAnalyticsLogger.js';
import {useDiscoveryLists} from './useDiscoveryLists.js';

export type {
  DiscoveryActionItem,
  DiscoveryCardActionData,
  DiscoveryCardActionLabels,
} from './discoveryCardActionBuilders.js';

const useInvalidateDiscovery = (userId: string) => {
  const queryClient = useQueryClient();
  const logger = useAnalyticsLogger();
  return () => {
    invalidateDiscoveryQueries(queryClient, logger, userId);
  };
};

const useDiscoveryMutation = (
  mutationFn: (id: string) => Promise<unknown>,
  onSuccess: () => void,
): DiscoveryMutation => useMutation({mutationFn, onSuccess});

type MutationHelpers = {
  inv: () => void;
  withExtra: (queryKey: readonly unknown[]) => () => void;
};

const useSaveHideMutations = (
  client: EciperayClient,
  userId: string,
  helpers: MutationHelpers,
) => {
  const saveMutation = useDiscoveryMutation(
    id => client.discovery.save(id),
    helpers.inv,
  );
  const unsaveMutation = useDiscoveryMutation(
    id => client.discovery.unsave(id),
    helpers.inv,
  );
  const hideMutation = useDiscoveryMutation(
    id => client.discovery.hide(id),
    helpers.withExtra(queryKeys.hiddenRecipes(userId)),
  );
  const showLessMutation = useDiscoveryMutation(
    id => client.discovery.showLess(id),
    helpers.withExtra(queryKeys.showLess(userId)),
  );
  return {saveMutation, unsaveMutation, hideMutation, showLessMutation};
};

const useFollowMutations = (
  client: EciperayClient,
  userId: string,
  helpers: MutationHelpers,
) => {
  const followMutation = useDiscoveryMutation(
    id => client.discovery.follow(id),
    helpers.withExtra(queryKeys.following(userId)),
  );
  const unfollowMutation = useDiscoveryMutation(
    id => client.discovery.unfollow(id),
    helpers.withExtra(queryKeys.following(userId)),
  );
  return {followMutation, unfollowMutation};
};

const useDiscoveryCardMutations = (
  client: EciperayClient,
  userId: string,
): DiscoveryCardMutations => {
  const inv = useInvalidateDiscovery(userId);
  const queryClient = useQueryClient();
  const logger = useAnalyticsLogger();
  const withExtra =
    (queryKey: readonly unknown[]) =>
    () => {
      inv();
      invalidateDiscoveryQuery(queryClient, logger, queryKey);
    };
  const helpers: MutationHelpers = {inv, withExtra};
  const saveHide = useSaveHideMutations(client, userId, helpers);
  const follow = useFollowMutations(client, userId, helpers);
  return {...saveHide, ...follow};
};

/**
 * Discovery card actions (#794 tranche 2): Save/Unsave, Not interested,
 * Show less like this, and Follow/Unfollow, wired once so hosts pass
 * identical actions. Labels are state-aware from the viewer's saved and
 * following lists; every mutation invalidates the feed/saved queries
 * (plus its own hidden/show-less/following keys). A dual-state host
 * passes `enabled: false` when the viewer has no lists to load.
 *
 * Signed-out viewers (#1429): a host passes `onSignedOutAction` and the
 * same actions render in their unpressed, not-yet-applied state, but every
 * press calls that callback (the web host routes to sign-in, mirroring
 * the recipe-detail slim-bar favorite, #881) instead of firing a
 * mutation — guests see the actions and sign in only at the moment
 * they use one (#794, Stephen's 2026-12-07 decision).
 */
export const useDiscoveryCardActions = ({
  client,
  userId,
  labels,
  enabled = true,
  onSignedOutAction,
}: {
  client: EciperayClient;
  userId: string;
  labels: DiscoveryCardActionLabels;
  enabled?: boolean;
  onSignedOutAction?: () => void;
}) => {
  const mutations = useDiscoveryCardMutations(client, userId);
  const handlers: ActionHandlers =
    onSignedOutAction ?
      {
        toggleSave: () => {
          onSignedOutAction();
        },
        hide: () => {
          onSignedOutAction();
        },
        showLess: () => {
          onSignedOutAction();
        },
        toggleFollow: () => {
          onSignedOutAction();
        },
      }
    : createActionHandlers(mutations);
  const lists = useDiscoveryLists(
    client,
    userId,
    onSignedOutAction ? false : enabled,
  );
  const actionsFor = (item: DiscoveryActionItem): DiscoveryCardActionData[] =>
    buildDiscoveryCardActions({
      item,
      labels,
      userId,
      savedRecipeIds: lists.savedRecipeIds,
      hiddenRecipeIds: lists.hiddenRecipeIds,
      showLessRecipeIds: lists.showLessRecipeIds,
      followingIds: lists.followingIds,
      handlers,
    });
  return {...lists, actionsFor};
};
