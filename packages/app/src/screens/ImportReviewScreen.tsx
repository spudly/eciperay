import {
  errorMessage,
  IMPORT_REVIEW_PROVENANCE_OPTIONS,
  ImportReviewPage,
  initialImportReviewProvenance,
  isSameProvenance,
  isServerDerivedProvenance,
  queryKeys,
  recipeDetailToInput,
  recipePreviewViewData,
  resolveImportReviewProvenance,
  useAnalytics,
  type ImportReviewProvenanceSelection,
  type RecipePreviewViewData,
} from '@eciperay/client';
import {CommonActions} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useMemo, useRef, useState} from 'react';

import {eciperay} from '../lib/api';
import type {AddStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<AddStackParamList, 'ImportReview'>;

export const ImportReviewScreen = ({route, navigation}: Props) => {
  const {recipeId} = route.params;
  const queryClient = useQueryClient();
  const analytics = useAnalytics();

  const {data: recipe, isLoading} = useQuery({
    queryKey: queryKeys.recipe(recipeId),
    queryFn: () => eciperay.recipes.get(recipeId),
    enabled: recipeId.length > 0,
  });

  // Leaving the import flow for the Recipes tab completes the import
  // session: reset the Add stack to its root so a later tap on the Add tab
  // starts a fresh import instead of resurrecting this review (#533).
  // Guarded: if this review already left the Add stack while the mutation
  // was in flight, a stale completion must not reset the stack out from
  // under a newer screen (e.g. a fresh ManualEntry form).
  const resetAddStack = () => {
    const stillInStack = navigation
      .getState()
      .routes.some(stackRoute => stackRoute.key === route.key);
    if (!stillInStack) {
      return;
    }
    navigation.dispatch(
      CommonActions.reset({index: 0, routes: [{name: 'AddScreen'}]}),
    );
  };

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
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.recipe(recipeId),
      });
      resetAddStack();
      navigation
        .getParent()
        ?.navigate('Recipes', {screen: 'RecipeDetail', params: {recipeId}});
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
      resetAddStack();
      navigation
        .getParent()
        ?.navigate('Recipes', {
          screen: 'EditVersion',
          params: {recipeId, versionId: version.id},
        });
    },
  });

  const busy = acceptMutation.isPending || startEditsMutation.isPending;
  const mutationError =
    acceptMutation.error || startEditsMutation.error
      ? errorMessage(acceptMutation.error ?? startEditsMutation.error)
      : null;

  // #1098: the app died after a successful import with no $exception
  // captured, so the preview mapping over the freshly imported recipe
  // runs guarded: a throw here is captured with its stage and recipe
  // id and the review still renders (with an empty preview and the
  // error shown) instead of taking the screen — or the app — down.
  const previewResult = useMemo<{
    preview: RecipePreviewViewData | null;
    error: unknown;
  }>(() => {
    if (!recipe) {
      return {preview: null, error: null};
    }
    try {
      return {
        preview: recipePreviewViewData(recipeDetailToInput(recipe)),
        error: null,
      };
    } catch (error) {
      return {preview: null, error};
    }
  }, [recipe]);

  const capturedPreviewError = useRef<unknown>(null);
  useEffect(() => {
    if (previewResult.error && capturedPreviewError.current !== previewResult.error) {
      capturedPreviewError.current = previewResult.error;
      analytics.captureException(previewResult.error, {
        stage: 'import_review_preview',
        recipe_id: recipeId,
      });
    }
  }, [analytics, previewResult.error, recipeId]);

  // #1098 stage trail: recipe_imported fires before the navigate to
  // this screen; this event marks the review actually rendering for
  // the imported recipe, so a future post-import death is bracketed
  // to before or after this point from the event stream alone.
  const trackedReviewOpen = useRef<string | null>(null);
  useEffect(() => {
    if (previewResult.preview && trackedReviewOpen.current !== recipeId) {
      trackedReviewOpen.current = recipeId;
      analytics.track('import_review_opened', {recipe_id: recipeId});
    }
  }, [analytics, previewResult.preview, recipeId]);

  // #667: the DS ImportReviewPage carries no `loading` prop and its
  // preview comes from the loaded recipe, so render nothing while it
  // loads instead of the retired local spinner gate.
  if (isLoading || !recipe) {
    return null;
  }

  const preview: RecipePreviewViewData = previewResult.preview ?? {
    title: recipe.title,
    ingredients: [],
    instructions: [],
  };
  const error = previewResult.error
    ? 'The imported recipe could not be previewed. You can still accept it or make edits.'
    : mutationError;
  const versionLabel = recipe.versionNumber ? `v${recipe.versionNumber}` : 'v1';

  return (
    <ImportReviewPage
      versionLabel={versionLabel}
      imageUrl={recipe.imageUrl}
      preview={preview}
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
