import {queryKeys} from '@eciperay/client';
import {
  AdminDataQualityPage as AdminDataQualityPageView,
  type AdminDataQualityProvenance,
  type AdminDataQualityRow,
  type AdminDataQualityWarning,
} from '@spudly/ui';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import {eciperay} from '../lib/api.js';

import {buildAdminNav} from './adminNav.js';

/**
 * Admin data-quality host (#842): feeds the DS page the aggregate
 * queue from `adminApi` and wires its five action callbacks to the
 * action endpoints (shipped in #835). Editorial warnings carry an
 * `editorHref` deep link into the version editor for that recipe —
 * the DS page renders the warning as plain text without one, so the
 * host always supplies it.
 */
export const AdminDataQualityPage = () => {
  const queryClient = useQueryClient();

  const {data, isLoading} = useQuery({
    queryKey: queryKeys.adminDataQuality(),
    queryFn: () => eciperay.admin.dataQuality(),
  });

  const invalidateQueue = () =>
    queryClient.invalidateQueries({queryKey: queryKeys.adminDataQuality()});

  const generateImageMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.generateImage(recipeId),
    onSuccess: invalidateQueue,
  });
  const runLinkingMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.runLinking(recipeId),
    onSuccess: invalidateQueue,
  });
  const setProvenanceMutation = useMutation({
    mutationFn: ({
      recipeId,
      provenance,
    }: {
      recipeId: string;
      provenance: AdminDataQualityProvenance;
    }) => eciperay.admin.setProvenance(recipeId, provenance),
    onSuccess: invalidateQueue,
  });
  const rewordMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.reword(recipeId),
    onSuccess: invalidateQueue,
  });
  const makePublicMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.makePublic(recipeId),
    onSuccess: invalidateQueue,
  });

  // The DS page's failure contract (#374 pattern): a handler that
  // resolves `false` or rejects renders the page's own error alert,
  // so each action drives its mutation with mutateAsync and reports
  // the outcome as a boolean.
  const runAction = async (run: () => Promise<unknown>) => {
    try {
      await run();
      return true;
    } catch {
      return false;
    }
  };

  const rows: AdminDataQualityRow[] = (data?.items ?? []).map(item => ({
    recipeId: item.recipeId,
    versionId: item.versionId,
    title: item.title,
    ownerEmail: item.ownerEmail,
    visibility: item.visibility,
    imageUrl: item.imageUrl,
    provenance: item.provenance,
    issues: item.issues,
    warnings: item.warnings.map(
      (warning): AdminDataQualityWarning => ({
        ...warning,
        editorHref: `/recipes/${item.recipeId}/versions/${item.versionId}/edit`,
      }),
    ),
  }));

  return (
    <AdminDataQualityPageView
      adminNav={buildAdminNav('data-quality')}
      rows={rows}
      loading={isLoading}
      onGenerateImage={recipeId =>
        runAction(() => generateImageMutation.mutateAsync(recipeId))
      }
      onRunLinking={recipeId =>
        runAction(() => runLinkingMutation.mutateAsync(recipeId))
      }
      onSetProvenance={(recipeId, provenance) =>
        runAction(() =>
          setProvenanceMutation.mutateAsync({recipeId, provenance}),
        )
      }
      onReword={recipeId =>
        runAction(() => rewordMutation.mutateAsync(recipeId))
      }
      onMakePublic={recipeId =>
        runAction(() => makePublicMutation.mutateAsync(recipeId))
      }
    />
  );
};
