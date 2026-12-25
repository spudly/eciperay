import {queryKeys, useAuth} from '@eciperay/client';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import {eciperay} from '../lib/api';

// Recipe detail slim-bar favorite (#881, mirroring the web
// shell's #989 wiring): the viewer's saved list decides the
// favorite state for the recipe on the active RecipeDetail
// drill, and the toggle saves/unsaves through the discovery API,
// invalidating the saved-recipes cache the browse and profile
// read. The query follows the native screens' signed-in gating
// (#794: enabled only with a session) — a signed-out viewer's
// press is handed to the caller's sign-in path instead of
// saving, the native equivalent of the web shell's /login
// redirect.
export const useRecipeDetailFavorite = (
  recipeId: string | null,
  onSignInRequired: () => void,
): {isFavorite: boolean; onPress: () => void} => {
  const {session} = useAuth();
  const isSignedIn = session !== null && session !== undefined;
  const userId = session?.user?.id ?? 'anonymous';
  const queryClient = useQueryClient();
  const {data: savedRecipes} = useQuery({
    queryKey: queryKeys.savedRecipes(userId),
    queryFn: () => eciperay.discovery.listSaved({limit: 100}),
    enabled: isSignedIn && recipeId !== null,
  });
  const isFavorite =
    recipeId !== null &&
    (savedRecipes?.some(item => item.recipeId === recipeId) ?? false);
  const toggleFavoriteMutation = useMutation({
    mutationFn: async () => {
      if (!recipeId) {
        return;
      }
      if (isFavorite) {
        await eciperay.discovery.unsave(recipeId);
      } else {
        await eciperay.discovery.save(recipeId);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.savedRecipes(userId),
      });
    },
  });
  const onPress = () => {
    if (!isSignedIn) {
      onSignInRequired();
      return;
    }
    toggleFavoriteMutation.mutate();
  };
  return {isFavorite, onPress};
};
