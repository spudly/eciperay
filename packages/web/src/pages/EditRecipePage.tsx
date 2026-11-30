import {
  buildRecipePath,
  invalidateRecipeQueries,
  queryKeys,
  recipeDetailToInput,
} from '@eciperay/client';
import {EditRecipePage as EditRecipeShell} from '@spudly/ui';
import {useLingui} from '@lingui/react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {useNavigate, useParams} from 'react-router-dom';
import type {RecipeInput} from '@eciperay/types';

import {eciperay} from '../lib/api.js';

import {RecipeFormHost} from './RecipeFormHost.js';

export const EditRecipePage = () => {
  const {i18n} = useLingui();
  const {recipeId = ''} = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {data: recipe, isLoading} = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
    enabled: recipeId.length > 0,
  });

  const versionId = recipe?.versionId;

  const handleSubmit = async (input: RecipeInput) => {
    const updated = await eciperay.recipes.put(recipeId, input);
    await invalidateRecipeQueries(queryClient, recipeId, versionId);
    void navigate(buildRecipePath(updated));
  };

  // #667: the DS EditRecipePage shell carries no `loading` prop and the
  // form cannot render without the recipe, so render nothing while it
  // loads instead of the retired local spinner gate.
  if (isLoading || !recipe) {
    return null;
  }

  return (
    <EditRecipeShell>
      <RecipeFormHost
        initial={recipeDetailToInput(recipe)}
        recipeId={recipeId}
        contentLocked
        submitLabel={i18n._({
          id: 'recipeForm.submitSaveChanges',
          message: 'Save Changes',
        })}
        onSubmit={handleSubmit}
      />
    </EditRecipeShell>
  );
};
