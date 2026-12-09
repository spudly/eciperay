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
import {queryKeys} from './queryKeys.js';

export type {
  DiscoveryActionItem,
  DiscoveryCardActionData,
  DiscoveryCardActionLabels,
} from './discoveryCardActionBuilders.js';

const useInvalidateDiscovery = (userId: string) => {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.discoveryFeed(userId),
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.savedRecipes(userId),
    });
    void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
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
  const withExtra =
    (queryKey: readonly unknown[]) =>
    () => {
      inv();
      void queryClient.invalidateQueries({queryKey});
    };
  const helpers: MutationHelpers = {inv, withExtra};
  const saveHide = useSaveHideMutations(client, userId, helpers);
  const follow = useFollowMutations(client, userId, helpers);
  return {...saveHide, ...follow};
};

type DiscoveryLists = {
  savedRecipes: Awaited<ReturnType<EciperayClient['discovery']['listSaved']>>;
  savedRecipeIds: Set<string>;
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
  const savedRecipes = savedQuery.data ?? [];
  const savedRecipeIds = new Set(savedRecipes.map(saved => saved.recipeId));
  const followingIds = new Set(
    (followingQuery.data ?? []).map(follow => follow.followeeId),
  );
  return {savedRecipes, savedRecipeIds, followingIds};
};

/**
 * Discovery card actions (#794 tranche 2, Stephen's decisions
 * 2026-12-07): Save/Unsave, Not interested (hard hide), Show less
 * like this, and Follow/Unfollow as the fourth action — wired once
 * here so the web and native hosts pass identical actions into their
 * `toDiscoveryItem` mappings.
 *
 * State comes from the viewer's own saved list and following list
 * (the tranche-1 client calls): the Save label is state-aware
 * (Save ↔ Unsave), and Follow flips the same way. Every mutation
 * invalidates the feed + saved queries (plus the hidden / show-less /
 * following keys its own action touches), so the card, the merged
 * Saved badge in the own list, and the Profile lists all refresh
 * from the server's truth.
 *
 * Signed-out viewers never reach this hook — the hosts render the
 * public browse with no actions at all (guests must register/login
 * for favorites/follows/etc, per Stephen's decision). A host that
 * renders for both states passes `enabled: false` while signed out,
 * which keeps the saved/following queries from firing at all.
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
      followingIds: lists.followingIds,
      handlers,
    });
  return {
    savedRecipes: lists.savedRecipes,
    savedRecipeIds: lists.savedRecipeIds,
    followingIds: lists.followingIds,
    actionsFor,
  };
};
