import {useQuery} from '@tanstack/react-query';

import type {EciperayClient} from './createEciperayClient.js';
import {queryKeys} from './queryKeys.js';

export type DiscoveryLists = {
  savedRecipes: Awaited<ReturnType<EciperayClient['discovery']['listSaved']>>;
  savedRecipeIds: Set<string>;
  hiddenRecipeIds: Set<string>;
  showLessRecipeIds: Set<string>;
  followingIds: Set<string>;
};

type SavedFollowingLists = Pick<
  DiscoveryLists,
  'savedRecipes' | 'savedRecipeIds' | 'followingIds'
>;

const useSavedFollowingLists = (
  client: EciperayClient,
  userId: string,
  enabled: boolean,
): SavedFollowingLists => {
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
  return {
    savedRecipes,
    savedRecipeIds: new Set(savedRecipes.map(saved => saved.recipeId)),
    followingIds: new Set(
      (followingQuery.data ?? []).map(follow => follow.followeeId),
    ),
  };
};

type ToggleLists = Pick<DiscoveryLists, 'hiddenRecipeIds' | 'showLessRecipeIds'>;

const useToggleLists = (
  client: EciperayClient,
  userId: string,
  enabled: boolean,
): ToggleLists => {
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
  return {
    hiddenRecipeIds: new Set(
      (hiddenQuery.data ?? []).map(hidden => hidden.recipeId),
    ),
    showLessRecipeIds: new Set(
      (showLessQuery.data ?? []).map(item => item.sourceRecipeId),
    ),
  };
};

export const useDiscoveryLists = (
  client: EciperayClient,
  userId: string,
  enabled: boolean,
): DiscoveryLists => ({
  ...useSavedFollowingLists(client, userId, enabled),
  ...useToggleLists(client, userId, enabled),
});
