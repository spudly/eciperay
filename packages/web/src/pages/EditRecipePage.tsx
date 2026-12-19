import {
  buildRecipePath,
  EditRecipePage as EditRecipeShell,
  invalidateRecipeQueries,
  queryKeys,
  recipeDetailToInput,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {
  QueryErrorResetBoundary,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import type {RecipeInput} from '@eciperay/types';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

import {RecipeFormHost} from './RecipeFormHost.js';

type EditRecipeContentProps = {
  recipeId: string;
};

/**
 * The edit recipe section (#1229 tranche 4): the recipe read,
 * converted to `useSuspenseQuery`. The old `enabled: recipeId`
 * gate is restructured, not swapped: the host renders this content
 * component only when the route carries a recipe id (a
 * conditionally rendered child), so the hook itself is ungated. A
 * failure throws to the section's QueryErrorBoundary in the host
 * instead of the old render-nothing-forever state. The submit
 * handler stays in this component (interactive state does not
 * convert).
 */
const EditRecipeContent = ({recipeId}: EditRecipeContentProps) => {
  const {i18n} = useLingui();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {data: recipe} = useSuspenseQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
  });

  const versionId = recipe.versionId;

  const handleSubmit = async (input: RecipeInput) => {
    const updated = await eciperay.recipes.put(recipeId, input);
    await invalidateRecipeQueries(queryClient, recipeId, versionId);
    void navigate(buildRecipePath(updated));
  };

  return (
    <EditRecipeShell>
      <RecipeFormHost
        initial={recipeDetailToInput(recipe)}
        recipeId={recipeId}
        submitLabel={i18n._({
          id: 'recipeForm.submitSaveChanges',
          message: 'Save Changes',
        })}
        onSubmit={handleSubmit}
      />
    </EditRecipeShell>
  );
};

export const EditRecipePage = () => {
  const {recipeId = ''} = useParams();

  // No recipe id in the route: nothing can load, so render nothing
  // (the old disabled query's state) and the suspense content below
  // is rendered only with a recipe id (#1229 constraint: no gated
  // suspense queries).
  if (recipeId.length === 0) {
    return null;
  }

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => (
            <RouteErrorView
              isNotFound={false}
              action={{label: 'Try again', onPress: retry}}
            />
          )}
        >
          {/* #667: the DS EditRecipePage shell carries no `loading`
              prop and the form cannot render without the recipe, so
              the Suspense fallback renders nothing while the read
              is in flight, as the old loading gate did. */}
          <Suspense fallback={null}>
            <EditRecipeContent recipeId={recipeId} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
