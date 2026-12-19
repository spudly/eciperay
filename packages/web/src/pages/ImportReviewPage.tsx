import {
  buildRecipePath,
  errorMessage,
  IMPORT_REVIEW_PROVENANCE_OPTIONS,
  ImportReviewPage as ImportReviewPageView,
  initialImportReviewProvenance,
  isSameProvenance,
  isServerDerivedProvenance,
  queryKeys,
  recipeDetailToInput,
  recipePreviewViewData,
  resolveImportReviewProvenance,
  type ImportReviewProvenanceSelection,
} from '@eciperay/client';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

type ImportReviewContentProps = {
  recipeId: string;
};

/**
 * The import review section (#1229 tranche 4): the recipe read,
 * converted to `useSuspenseQuery`. The old `enabled: recipeId`
 * gate is restructured, not swapped: the host renders this content
 * component only when the route carries a recipe id (a
 * conditionally rendered child), so the hook itself is ungated. A
 * failure throws to the section's QueryErrorBoundary in the host
 * instead of the old render-nothing-forever state. The provenance
 * selection state and the confirm mutations stay in this component
 * (interactive state does not convert).
 */
const ImportReviewContent = ({recipeId}: ImportReviewContentProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {data: recipe} = useSuspenseQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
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
  if (seededFor !== recipeId) {
    setSeededFor(recipeId);
    setSelection(
      initialImportReviewProvenance(recipe.provenance, recipe.sourceUrl),
    );
  }

  const saveProvenance = async () => {
    // Provenance the creation path already determined (e.g. a text
    // import) needs no declaration — unless the user actively picked
    // a type in the form, which is then resolved normally below.
    if (!selection.typeId && isServerDerivedProvenance(recipe.provenance)) {
      return;
    }
    const resolved = resolveImportReviewProvenance(selection);
    if ('error' in resolved) {
      throw new Error(resolved.error);
    }
    if (!isSameProvenance(resolved.provenance, recipe.provenance)) {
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

export const ImportReviewPage = () => {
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
          {/* #667: the DS ImportReviewPage carries no `loading` prop
              and its preview comes from the loaded recipe, so the
              Suspense fallback renders nothing while the read is in
              flight, as the old loading gate did. */}
          <Suspense fallback={null}>
            <ImportReviewContent recipeId={recipeId} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
