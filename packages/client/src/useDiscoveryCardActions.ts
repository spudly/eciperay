import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import type {EciperayClient} from './createEciperayClient.js';
import {
  buildDiscoveryCardActions,
  createActionHandlers,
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

type DiscoveryLists = {
  savedRecipes: Awaited<ReturnType<EciperayClient['discovery']['listSaved']>>;
  savedRecipeIds: Set<string>;
  hiddenRecipeIds: Set<string>;
  showLessRecipeIds: Set<string>;
  followingIds: Set<string>;
};

const useDiscoveryLists = (
  client: EciperayClient,
  userId: string,
  enabled: boolean,
): DiscoveryLists => {
  const savedQuery = useQuery({
    queryKey: queryKeys.savedRecipes(userId),
    queryFn: () => client.discovery.listSaved({limit: 100}),
    enabled,
  });
  const followingQuery = useQuery({
    queryKey: queryKeys.following(userId),
    queryFn: () => client.discovery.listFollowing(),
    enabled,
  });
  // The tile toggles' pressed states (#794 tranche 4, DS #1205): the
  // hidden and show-less lists are what make Not interested and Show
  // less render pressed, the same way the saved list drives Save.
  const hiddenQuery = useQuery({
    queryKey: queryKeys.hiddenRecipes(userId),
    queryFn: () => client.discovery.listHidden({limit: 100}),
    enabled,
  });
  const showLessQuery = useQuery({
    queryKey: queryKeys.showLess(userId),
    queryFn: () => client.discovery.listShowLess(),
    enabled,
  });
  const savedRecipes = savedQuery.data ?? [];
  const savedRecipeIds = new Set(savedRecipes.map(saved => saved.recipeId));
  const hiddenRecipeIds = new Set(
    (hiddenQuery.data ?? []).map(hidden => hidden.recipeId),
  );
  const showLessRecipeIds = new Set(
    (showLessQuery.data ?? []).map(item => item.sourceRecipeId),
  );
  const followingIds = new Set(
    (followingQuery.data ?? []).map(follow => follow.followeeId),
  );
  return {
    savedRecipes,
    savedRecipeIds,
    hiddenRecipeIds,
    showLessRecipeIds,
    followingIds,
  };
};

/**
 * Discovery card actions (#794 tranche 2): Save/Unsave, Not interested,
 * Show less like this, and Follow/Unfollow, wired once so hosts pass
 * identical actions. Labels are state-aware from the viewer's saved and
 * following lists; every mutation invalidates the feed/saved queries
 * (plus its own hidden/show-less/following keys). Signed-out viewers
 * never reach this hook; a dual-state host passes `enabled: false`.
 */
export const useDiscoveryCardActions = ({
  client,
  userId,
  labels,
  enabled = true,
}: {
  client: EciperayClient;
  userId: string;
  labels: DiscoveryCardActionLabels;
  enabled?: boolean;
}) => {
  const mutations = useDiscoveryCardMutations(client, userId);
  const handlers = createActionHandlers(mutations);
  const lists = useDiscoveryLists(client, userId, enabled);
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
  return {
    savedRecipes: lists.savedRecipes,
    savedRecipeIds: lists.savedRecipeIds,
    hiddenRecipeIds: lists.hiddenRecipeIds,
    showLessRecipeIds: lists.showLessRecipeIds,
    followingIds: lists.followingIds,
    actionsFor,
  };
};
