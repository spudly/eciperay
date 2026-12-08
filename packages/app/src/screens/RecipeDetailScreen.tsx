import {
  queryKeys,
  recipeImageRefetchInterval,
  recordRecipeView,
  removeRecipeView,
  useDeleteRecipe,
  useRecipeImagePending,
} from '@eciperay/client';
import type {RecipeDetail} from '@eciperay/types';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {Alert} from 'react-native';

import {RecipeDetailPage} from '@spudly/ui';

import {RecipeDetailView} from '../hosts/recipe/RecipeDetailView';
import {eciperay} from '../lib/api';
import {mergeVersionIntoRecipe} from '@eciperay/client';
import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage';
import type {RecipesStackParamList} from '../navigation/types';

type DetailProps = NativeStackScreenProps<
  RecipesStackParamList,
  'RecipeDetail'
>;

export const RecipeDetailScreen = ({route, navigation}: DetailProps) => {
  const {recipeId, versionId: initialVersionId} = route.params;
  const [servings, setServings] = useState<number | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    initialVersionId ?? null,
  );
  const queryClient = useQueryClient();
  // Deletion itself is the shared useDeleteRecipe (#676); the RN
  // Alert confirmation stays here at the host's edge.
  const {deleteRecipe} = useDeleteRecipe(eciperay, recipeId, {
    onDeleted: () => {
      navigation.navigate('RecipesList');
    },
    removeFromHistory: () =>
      removeRecipeView(recipeViewHistoryStorage, recipeId),
  });
  const confirmDelete = (recipe: RecipeDetail) => {
    Alert.alert('Delete recipe', `Delete "${recipe.title}"?`, [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteRecipe();
        },
      },
    ]);
  };

  const invalidateRecentlyViewed = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.recipes('home-recently-viewed'),
    });
  }, [queryClient]);

  useEffect(() => {
    void recordRecipeView(recipeViewHistoryStorage, recipeId).then(() => {
      invalidateRecentlyViewed();
    });
  }, [recipeId, invalidateRecentlyViewed]);

  const {data: recipe, isLoading} = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
    // #879: while the recipe's auto-generated image may still be in
    // flight, re-check on the poll interval; the helper returns false
    // (no polling) once the image arrives or the window expires.
    refetchInterval: query => recipeImageRefetchInterval(query.state.data),
  });

  const activeVersionId = selectedVersionId ?? recipe?.versionId ?? '';

  const {data: versions = []} = useQuery({
    queryKey: queryKeys.versions(recipeId),
    queryFn: () => eciperay.versions.list(recipeId),
    enabled: recipeId.length > 0,
  });

  const viewingAlternateVersion =
    recipe !== undefined && activeVersionId !== recipe.versionId;

  const {data: versionDetail} = useQuery({
    queryKey: queryKeys.version(recipeId, activeVersionId),
    queryFn: () => eciperay.versions.get(recipeId, activeVersionId),
    enabled: recipeId.length > 0 && viewingAlternateVersion,
  });

  const displayRecipe = useMemo(() => {
    if (!recipe) {
      return null;
    }
    if (viewingAlternateVersion && versionDetail) {
      return mergeVersionIntoRecipe(recipe, versionDetail);
    }
    return recipe;
  }, [recipe, viewingAlternateVersion, versionDetail]);

  // #879: the image-pending state the view passes to the DS page (its
  // skeleton hero); the hook clears it when the generation window
  // expires, and the query above stops polling then too.
  const isImagePending = useRecipeImagePending(displayRecipe);

  useEffect(() => {
    if (route.params.versionId) {
      setSelectedVersionId(route.params.versionId);
      navigation.setParams({versionId: undefined});
    }
  }, [navigation, route.params.versionId]);

  useEffect(() => {
    setServings(null);
  }, [activeVersionId]);

  // #667: the DS page's own loading state replaces the retired local
  // spinner gate: the view only ever receives the ready state, and a
  // missing recipe stays on the loading state — the screen has no
  // distinct not-found UI.
  if (isLoading || !recipe || !displayRecipe) {
    return <RecipeDetailPage state="loading" />;
  }

  const currentServings = servings ?? displayRecipe.servings;
  const scaleFactor = currentServings / displayRecipe.servings;

  return (
    <RecipeDetailView
      recipe={recipe}
      displayRecipe={displayRecipe}
      isImagePending={isImagePending}
      versions={versions}
      currentServings={currentServings}
      scaleFactor={scaleFactor}
      onServingsChange={setServings}
      onDelete={() => {
        confirmDelete(recipe);
      }}
      onViewVersion={versionId => {
        setSelectedVersionId(versionId);
      }}
      onEditVersion={
        /* istanbul ignore next -- RecipeDetailView never invokes onEditVersion: version editing goes through the view's editDraftHref link, so this wiring is defensive only */
        versionId => {
          navigation.navigate('EditVersion', {recipeId: recipe.id, versionId});
        }
      }
    />
  );
};
