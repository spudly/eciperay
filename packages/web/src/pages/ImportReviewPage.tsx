import {
  buildRecipePath,
  errorMessage,
  IMPORT_REVIEW_PROVENANCE_OPTIONS,
  initialImportReviewProvenance,
  isSameProvenance,
  isServerDerivedProvenance,
  queryKeys,
  recipeDetailToInput,
  recipePreviewViewData,
  resolveImportReviewProvenance,
  type ImportReviewProvenanceSelection,
} from '@eciperay/client';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';

import {ImportReviewPage as ImportReviewPageView} from '@spudly/ui';

import {eciperay} from '../lib/api.js';

export const ImportReviewPage = () => {
  const {recipeId = ''} = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {data: recipe, isLoading} = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
    enabled: recipeId.length > 0,
  });

  // #609: provenance is declared on the review step and saved on
  // confirm — the shared client mapping resolves the selection to
  // the stored record (cookbook = free-text cookbook name, no
  // lookup) and validates it before either confirm action runs.
  const [selection, setSelection] =
    useState<ImportReviewProvenanceSelection>({
      typeId: undefined,
      value: '',
    });
  const [seededFor, setSeededFor] = useState<string | null>(null);
  if (recipe && seededFor !== recipeId) {
    setSeededFor(recipeId);
    setSelection(
      initialImportReviewProvenance(recipe.provenance, recipe.sourceUrl),
    );
  }

  const saveProvenance = async () => {
    // Provenance the creation path already determined (e.g. a text
    // import) needs no declaration — unless the user actively picked
    // a type in the form, which is then resolved normally below.
    if (!selection.typeId && isServerDerivedProvenance(recipe?.provenance)) {
      return;
    }
    const resolved = resolveImportReviewProvenance(selection);
    if ('error' in resolved) {
      throw new Error(resolved.error);
    }
    if (!isSameProvenance(resolved.provenance, recipe?.provenance)) {
      await eciperay.recipes.patchProvenance(recipeId, resolved.provenance);
    }
  };

  const acceptMutation = useMutation({
    mutationFn: async () => {
      await saveProvenance();
      return eciperay.recipes.acceptImport(recipeId);
    },
    onSuccess: async accepted => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.recipe(recipeId),
      });
      void navigate(buildRecipePath(accepted));
    },
  });

  const startEditsMutation = useMutation({
    mutationFn: async () => {
      await saveProvenance();
      return eciperay.versions.startImportEdits(recipeId);
    },
    onSuccess: async version => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.recipe(recipeId),
      });
      void navigate(`/recipes/${recipeId}/versions/${version.id}/edit`);
    },
  });

  const busy = acceptMutation.isPending || startEditsMutation.isPending;
  const error =
    acceptMutation.error || startEditsMutation.error
      ? errorMessage(acceptMutation.error ?? startEditsMutation.error)
      : null;

  // #667: the DS ImportReviewPage carries no `loading` prop and its
  // preview comes from the loaded recipe, so render nothing while it
  // loads instead of the retired local spinner gate.
  if (isLoading || !recipe) {
    return null;
  }

  const preview = recipeDetailToInput(recipe);
  const versionLabel = recipe.versionNumber ? `v${recipe.versionNumber}` : 'v1';

  return (
    <ImportReviewPageView
      versionLabel={versionLabel}
      imageUrl={recipe.imageUrl}
      preview={recipePreviewViewData(preview)}
      error={error}
      busy={busy}
      acceptPending={acceptMutation.isPending}
      editsPending={startEditsMutation.isPending}
      onAccept={() => {
        acceptMutation.mutate();
      }}
      onStartEdits={() => {
        startEditsMutation.mutate();
      }}
      provenanceOptions={IMPORT_REVIEW_PROVENANCE_OPTIONS}
      provenanceTypeId={selection.typeId}
      onProvenanceTypeChange={typeId => {
        setSelection(current => ({...current, typeId}));
      }}
      provenanceValue={selection.value}
      onProvenanceValueChange={value => {
        setSelection(current => ({...current, value}));
      }}
    />
  );
};
