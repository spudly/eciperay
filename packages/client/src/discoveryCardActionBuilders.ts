import type {UseMutationResult} from '@tanstack/react-query';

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

export type DiscoveryMutation = UseMutationResult<unknown, Error, string>;

export type DiscoveryCardMutations = {
  saveMutation: DiscoveryMutation;
  unsaveMutation: DiscoveryMutation;
  hideMutation: DiscoveryMutation;
  showLessMutation: DiscoveryMutation;
  followMutation: DiscoveryMutation;
  unfollowMutation: DiscoveryMutation;
};

export type ActionHandlers = {
  toggleSave: (item: DiscoveryActionItem, isSaved: boolean) => void;
  hide: (item: DiscoveryActionItem) => void;
  showLess: (item: DiscoveryActionItem) => void;
  toggleFollow: (authorId: string, isFollowing: boolean) => void;
};

export type BuildActionsParams = {
  item: DiscoveryActionItem;
  labels: DiscoveryCardActionLabels;
  userId: string;
  savedRecipeIds: Set<string>;
  followingIds: Set<string>;
  handlers: ActionHandlers;
};

export const createActionHandlers = (
  mutations: DiscoveryCardMutations,
): ActionHandlers => ({
  toggleSave: (item, isSaved) => {
    const mutation = isSaved
      ? mutations.unsaveMutation
      : mutations.saveMutation;
    mutation.mutate(item.id);
  },
  hide: item => {
    mutations.hideMutation.mutate(item.id);
  },
  showLess: item => {
    mutations.showLessMutation.mutate(item.id);
  },
  toggleFollow: (authorId, isFollowing) => {
    const mutation = isFollowing
      ? mutations.unfollowMutation
      : mutations.followMutation;
    mutation.mutate(authorId);
  },
});

const buildBaseActions = (
  params: BuildActionsParams,
  isSaved: boolean,
): DiscoveryCardActionData[] => {
  const {item, labels, handlers} = params;
  return [
    {
      id: 'save',
      label: isSaved ? labels.unsave : labels.save,
      onSelect: () => {
        handlers.toggleSave(item, isSaved);
      },
    },
    {
      id: 'not-interested',
      label: labels.notInterested,
      onSelect: () => {
        handlers.hide(item);
      },
    },
    {
      id: 'show-less',
      label: labels.showLess,
      onSelect: () => {
        handlers.showLess(item);
      },
    },
  ];
};

export const buildDiscoveryCardActions = (
  params: BuildActionsParams,
): DiscoveryCardActionData[] => {
  const {item, labels, userId, followingIds, handlers} = params;
  const actions = buildBaseActions(params, params.savedRecipeIds.has(item.id));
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
        handlers.toggleFollow(authorId, isFollowing);
      },
    });
  }
  return actions;
};
