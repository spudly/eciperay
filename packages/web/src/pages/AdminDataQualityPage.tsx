import {queryKeys} from '@eciperay/client';
import type {AdminDataQualityImageBackfillResult} from '@eciperay/types';
import {
  AdminDataQualityPage as AdminDataQualityPageView,
  type AdminDataQualityProvenance,
  type AdminDataQualityRow,
  type AdminDataQualityWarning,
} from '@spudly/ui';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useState} from 'react';

import {eciperay} from '../lib/api.js';

import {buildAdminNav} from './adminNav.js';

/**
 * Admin data-quality host (#842): feeds the DS page the aggregate
 * queue from `adminApi` and wires its five action callbacks to the
 * action endpoints (shipped in #835). Editorial warnings carry an
 * `editorHref` deep link into the version editor for that recipe —
 * the DS page renders the warning as plain text without one, so the
 * host always supplies it.
 *
 * Backfill all (#903): the DS page carries the per-entry Generate
 * image action; the host adds the queue-wide action above it. The
 * server processes the no-image queue sequentially and reports a
 * per-recipe outcome, and the host renders those outcomes as a
 * list — attached recipes leave the queue on the refetch, failed
 * ones stay queued and their outcome stays visible here. A failed
 * per-entry generation surfaces through the DS page's own error
 * alert: the server answers non-2xx for every non-attached outcome
 * (#903), so the host's boolean failure contract fires instead of
 * the failure reading as success.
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

  const [backfillResults, setBackfillResults] = useState<
    AdminDataQualityImageBackfillResult[] | null
  >(null);
  const [backfillFailed, setBackfillFailed] = useState(false);
  const backfillAllMutation = useMutation({
    mutationFn: () => eciperay.admin.generateAllImages(),
    onSuccess: results => {
      setBackfillResults(results.results);
      setBackfillFailed(false);
      invalidateQueue();
    },
    onError: () => {
      setBackfillResults(null);
      setBackfillFailed(true);
    },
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

  const noImageCount = (data?.items ?? []).filter(item =>
    item.issues.includes('no-image'),
  ).length;

  return (
    <>
      {(noImageCount > 0 || backfillResults !== null || backfillFailed) && (
        <section aria-label="Backfill missing images">
          <h2>Missing images</h2>
          <p>
            {noImageCount === 1
              ? '1 recipe in the queue has no image.'
              : `${noImageCount} recipes in the queue have no image.`}
          </p>
          <button
            type="button"
            disabled={backfillAllMutation.isPending || noImageCount === 0}
            onClick={() => {
              backfillAllMutation.mutate();
            }}
          >
            {backfillAllMutation.isPending
              ? 'Backfilling images…'
              : 'Backfill all missing images'}
          </button>
          {backfillFailed && (
            <p role="alert">
              Backfill all failed. No results were reported; the queue is
              unchanged.
            </p>
          )}
          {backfillResults && (
            <ul aria-label="Backfill results">
              {backfillResults.map(result => (
                <li key={result.recipeId}>
                  {result.title}:{' '}
                  {result.outcome === 'attached'
                    ? 'image generated'
                    : `not generated (${result.outcome}) — still in the queue`}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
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
    </>
  );
};
