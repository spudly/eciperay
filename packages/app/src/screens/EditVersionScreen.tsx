import {
  invalidateRecipeQueries,
  queryKeys,
  recipeVersionDetailToInput,
} from '@eciperay/client';
import {useState} from 'react';
import {useLingui} from '@lingui/react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {EditVersionPage} from '@spudly/ui';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import type {RecipeVersionInput} from '@eciperay/types';

import {RecipeForm} from '../hosts/recipe/RecipeForm';
import {eciperay} from '../lib/api';
import {recipeHref} from '../lib/deepLinks';
import type {RecipesStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RecipesStackParamList, 'EditVersion'>;

export const EditVersionScreen = ({route, navigation}: Props) => {
  const {i18n} = useLingui();
  const {recipeId, versionId} = route.params;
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

  // #610 named edits (DS #964): the shell's edit-name field is
  // controlled here; null means untouched, so the field shows the
  // draft's existing summary until the user edits it.
  const [editName, setEditName] = useState<string | null>(null);
  const editNameValue = editName ?? version?.changeSummary ?? '';

  const handleSubmit = async (input: RecipeVersionInput) => {
    const trimmed = editNameValue.trim();
    await eciperay.versions.put(recipeId, versionId, {
      ...input,
      changeSummary: trimmed.length > 0 ? trimmed : null,
    });
    await invalidateRecipeQueries(queryClient, recipeId, versionId);
    navigation.navigate('RecipeDetail', {recipeId, versionId});
  };

  // #667: the DS EditVersionPage needs the loaded version for its props
  // and carries no `loading` prop, so render nothing while it loads
  // instead of the retired local spinner gate.
  if (isLoading || !version) {
    return null;
  }

  return (
    <EditVersionPage
      versionNumber={version.versionNumber}
      changeSummary={version.changeSummary}
      showImportBanner={
        version.createdVia === 'import_review' && parentVersion !== undefined
      }
      parentVersionNumber={parentVersion?.versionNumber}
      notEditable={!version.isEditable}
      backHref={recipeHref(recipeId)}
      editName={editNameValue}
      onEditNameChange={setEditName}
    >
      <RecipeForm
        initial={recipeVersionDetailToInput(version)}
        recipeId={recipeId}
        parentVersion={parentVersion}
        submitLabel={i18n._({
          id: 'recipeForm.submitSaveDraft',
          message: 'Save Draft',
        })}
        onSubmit={handleSubmit}
      />
    </EditVersionPage>
  );
};
