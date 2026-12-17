import type {UseMutationResult} from '@tanstack/react-query';

/**
 * One discovery-card menu action as plain data (#794 tranche 2): the
 * shape the design system's DiscoveryCard action slot consumes
 * (`{id, label, onSelect}` — labels and behavior are the host's, per
 * the DS extraction rule). Declared structurally here so the client
 * package never imports the DS.
 */
/**
 * The DS semantic icon names the tile actions render (#794 tranche 4,
 * DS #1205): Stephen's mapping for the three tile toggles — save =
 * bookmark, not interested = thumbs down, show less = trash — plus
 * profile for the follow toggle. Declared as literals here so the
 * client package never imports the DS; each name is a DS `IconName`.
 */
type DiscoveryCardActionIcon = 'bookmark' | 'thumbsDown' | 'trash' | 'profile';

export type DiscoveryCardActionData = {
  id: string;
  label: string;
  icon: DiscoveryCardActionIcon;
  pressed: boolean;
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
  hiddenRecipeIds: Set<string>;
  showLessRecipeIds: Set<string>;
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

const buildSaveAction = (
  params: BuildActionsParams,
  isSaved: boolean,
): DiscoveryCardActionData => {
  const {item, labels, handlers} = params;
  return {
    id: 'save',
    label: isSaved ? labels.unsave : labels.save,
    icon: 'bookmark',
    pressed: isSaved,
    onSelect: () => {
      handlers.toggleSave(item, isSaved);
    },
  };
};

const buildHideAction = (
  params: BuildActionsParams,
): DiscoveryCardActionData => {
  const {item, labels, handlers} = params;
  return {
    id: 'not-interested',
    label: labels.notInterested,
    icon: 'thumbsDown',
    pressed: params.hiddenRecipeIds.has(item.id),
    onSelect: () => {
      handlers.hide(item);
    },
  };
};

const buildShowLessAction = (
  params: BuildActionsParams,
): DiscoveryCardActionData => {
  const {item, labels, handlers} = params;
  return {
    id: 'show-less',
    label: labels.showLess,
    icon: 'trash',
    pressed: params.showLessRecipeIds.has(item.id),
    onSelect: () => {
      handlers.showLess(item);
    },
  };
};

const buildBaseActions = (
  params: BuildActionsParams,
  isSaved: boolean,
): DiscoveryCardActionData[] => [
  buildSaveAction(params, isSaved),
  buildHideAction(params),
  buildShowLessAction(params),
];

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
      icon: 'profile',
      pressed: isFollowing,
      onSelect: () => {
        handlers.toggleFollow(authorId, isFollowing);
      },
    });
  }
  return actions;
};
