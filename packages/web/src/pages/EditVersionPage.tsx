import {
  buildRecipePath,
  invalidateRecipeQueries,
  queryKeys,
  recipeVersionDetailToInput,
} from '@eciperay/client';
import {EditVersionPage as EditVersionShell} from '@spudly/ui';
import {useLingui} from '@lingui/react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {useNavigate, useParams} from 'react-router-dom';
import type {RecipeVersionInput} from '@eciperay/types';

import {eciperay} from '../lib/api.js';

import {RecipeFormHost} from './RecipeFormHost.js';

export const EditVersionPage = () => {
  const {i18n} = useLingui();
  const {recipeId = '', versionId = ''} = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {data: version, isLoading} = useQuery({
    queryKey: queryKeys.version(recipeId, versionId),
    queryFn: () => eciperay.versions.get(recipeId, versionId),
    enabled: recipeId.length > 0 && versionId.length > 0,
  });

  const parentVersionId = version?.derivedFromVersionId ?? '';

  const {data: parentVersion} = useQuery({
    queryKey: queryKeys.version(recipeId, parentVersionId),
    queryFn: () => eciperay.versions.get(recipeId, parentVersionId),
    enabled: recipeId.length > 0 && parentVersionId.length > 0,
  });

  const handleSubmit = async (input: RecipeVersionInput) => {
    await eciperay.versions.put(recipeId, versionId, input);
    await invalidateRecipeQueries(queryClient, recipeId, versionId);
    void navigate(`${buildRecipePath({id: recipeId})}?versionId=${versionId}`);
  };

  // #667: the DS EditVersionPage needs the loaded version for its props
  // and carries no `loading` prop, so render nothing while it loads
  // instead of the retired local spinner gate.
  if (isLoading || !version) {
    return null;
  }

  return (
    <EditVersionShell
      versionNumber={version.versionNumber}
      changeSummary={version.changeSummary}
      showImportBanner={
        version.createdVia === 'import_review' && parentVersion !== undefined
      }
      parentVersionNumber={parentVersion?.versionNumber}
      notEditable={!version.isEditable}
      backHref={buildRecipePath({id: recipeId})}
    >
      <RecipeFormHost
        initial={recipeVersionDetailToInput(version)}
        recipeId={recipeId}
        parentVersion={parentVersion}
        submitLabel={i18n._({
          id: 'recipeForm.submitSaveDraft',
          message: 'Save Draft',
        })}
        onSubmit={handleSubmit}
      />
    </EditVersionShell>
  );
};
