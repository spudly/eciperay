import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import type {EciperayClient} from './createEciperayClient.js';
import {queryKeys} from './queryKeys.js';

/**
 * One discovery-card menu action as plain data (#794 tranche 2): the
 * shape the design system's DiscoveryCard action slot consumes
 * (`{id, label, onSelect}` — labels and behavior are the host's, per
 * the DS extraction rule). Declared structurally here so the client
 * package never imports the DS.
 */
export type DiscoveryCardActionData = {
  id: string;
  label: string;
  onSelect: () => void;
};

/** The host-localized labels for the four card actions. */
export type DiscoveryCardActionLabels = {
  save: string;
  unsave: string;
  notInterested: string;
  showLess: string;
  follow: string;
  unfollow: string;
};

/** The card-shaped minimum the actions are built for: the public
 * discovery item's id, plus the author's user id when the surface
 * carries one (the ranked feed does; the public search does not, so
 * search-mode cards simply get no Follow action). */
export type DiscoveryActionItem = {
  id: string;
  authorId?: string | null;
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
 * for favorites/follows/etc, per Stephen's decision).
 */
export const useDiscoveryCardActions = ({
  client,
  userId,
  labels,
}: {
  client: EciperayClient;
  userId: string;
  labels: DiscoveryCardActionLabels;
}) => {
  const queryClient = useQueryClient();

  const savedQuery = useQuery({
    queryKey: queryKeys.savedRecipes(userId),
    queryFn: () => client.discovery.listSaved({limit: 100}),
  });
  const followingQuery = useQuery({
    queryKey: queryKeys.following(userId),
    queryFn: () => client.discovery.listFollowing(),
  });

  const savedRecipes = savedQuery.data ?? [];
  const savedRecipeIds = new Set(savedRecipes.map(saved => saved.recipeId));
  const followingIds = new Set(
    (followingQuery.data ?? []).map(follow => follow.followeeId),
  );

  const invalidateDiscovery = () => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.discoveryFeed(userId),
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.savedRecipes(userId),
    });
    void queryClient.invalidateQueries({queryKey: ['publicRecipeDiscovery']});
  };

  const saveMutation = useMutation({
    mutationFn: (recipeId: string) => client.discovery.save(recipeId),
    onSuccess: invalidateDiscovery,
  });
  const unsaveMutation = useMutation({
    mutationFn: (recipeId: string) => client.discovery.unsave(recipeId),
    onSuccess: invalidateDiscovery,
  });
  const hideMutation = useMutation({
    mutationFn: (recipeId: string) => client.discovery.hide(recipeId),
    onSuccess: () => {
      invalidateDiscovery();
      void queryClient.invalidateQueries({
        queryKey: queryKeys.hiddenRecipes(userId),
      });
    },
  });
  const showLessMutation = useMutation({
    mutationFn: (recipeId: string) => client.discovery.showLess(recipeId),
    onSuccess: () => {
      invalidateDiscovery();
      void queryClient.invalidateQueries({
        queryKey: queryKeys.showLess(userId),
      });
    },
  });
  const followMutation = useMutation({
    mutationFn: (followeeId: string) => client.discovery.follow(followeeId),
    onSuccess: () => {
      invalidateDiscovery();
      void queryClient.invalidateQueries({
        queryKey: queryKeys.following(userId),
      });
    },
  });
  const unfollowMutation = useMutation({
    mutationFn: (followeeId: string) => client.discovery.unfollow(followeeId),
    onSuccess: () => {
      invalidateDiscovery();
      void queryClient.invalidateQueries({
        queryKey: queryKeys.following(userId),
      });
    },
  });

  const actionsFor = (item: DiscoveryActionItem): DiscoveryCardActionData[] => {
    const isSaved = savedRecipeIds.has(item.id);
    const actions: DiscoveryCardActionData[] = [
      {
        id: 'save',
        label: isSaved ? labels.unsave : labels.save,
        onSelect: () => {
          if (isSaved) {
            unsaveMutation.mutate(item.id);
          } else {
            saveMutation.mutate(item.id);
          }
        },
      },
      {
        id: 'not-interested',
        label: labels.notInterested,
        onSelect: () => {
          hideMutation.mutate(item.id);
        },
      },
      {
        id: 'show-less',
        label: labels.showLess,
        onSelect: () => {
          showLessMutation.mutate(item.id);
        },
      },
    ];
    // Follow needs a followee id and never targets the viewer
    // themselves (the feed excludes own recipes, but a searched card
    // could be the viewer's own public recipe).
    if (item.authorId && item.authorId !== userId) {
      const authorId = item.authorId;
      const isFollowing = followingIds.has(authorId);
      actions.push({
        id: 'follow',
        label: isFollowing ? labels.unfollow : labels.follow,
        onSelect: () => {
          if (isFollowing) {
            unfollowMutation.mutate(authorId);
          } else {
            followMutation.mutate(authorId);
          }
        },
      });
    }
    return actions;
  };

  return {savedRecipes, savedRecipeIds, followingIds, actionsFor};
};
