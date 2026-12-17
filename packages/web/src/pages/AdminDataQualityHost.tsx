import {
  AdminDataQualityPage,
  queryKeys,
  type AdminDataQualityPageProps,
  type AdminDataQualityNutritionMatch,
  type AdminDataQualityProvenance,
  type AdminDataQualityRow,
  type AdminDataQualityWarning,
} from '@eciperay/client';
import type {
  AdminDataQualityImageBackfillResult,
  AdminDataQualityItem,
  AdminDataQualityResponse,
} from '@eciperay/types';
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState} from 'react';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

import {buildAdminNav} from './adminNav.js';

type LinkingResolutions = {
  recipeId: string;
  collectives: NonNullable<
    Awaited<ReturnType<typeof eciperay.admin.runLinking>>['resolvedCollectives']
  >;
  rewordedSteps: NonNullable<
    Awaited<ReturnType<typeof eciperay.admin.runLinking>>['rewordedSteps']
  >;
};

/**
 * Admin data-quality host (#842): feeds the @eciperay/client
 * AdminDataQualityPage (#993, migrated from @spudly/ui under
 * DS #1137; host copy moved to @eciperay/client in #1033) the
 * aggregate queue from `adminApi` and wires its
 * five action callbacks to the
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
 * per-entry generation surfaces through the DS page's own failure
 * toast: the server answers non-2xx for every non-attached outcome
 * (#903), so the host's boolean failure contract fires instead of
 * the failure reading as success.
 *
 * Queue patching (#960): a per-row action used to invalidate the
 * whole queue — a refetch of the slowest endpoint in the app —
 * even though each action's effect on its row is known. The
 * per-row mutations now patch the cached queue in place with
 * `setQueryData` on success only (a failed mutation patches
 * nothing; the row keeps its data and warnings exactly as they
 * were). Each patch applies only the effect its result proves:
 * warnings are never recomputed host-side (the shared warnings
 * engine needs the full recipe detail, which the queue item does
 * not carry), so a patch touches warnings only where the action
 * itself settles them — none of the five actions does. When a
 * patch empties a row's `issues` list, the row leaves the cached
 * queue: it no longer matches the page's reason to exist. The
 * bulk backfill keeps its single invalidate — it is a queue-wide
 * action, not the per-click path.
 */
export const AdminDataQualityHost = () => {
  const queryClient = useQueryClient();

  const invalidateQueue = () =>
    queryClient.invalidateQueries({queryKey: queryKeys.adminDataQuality()});

  /**
   * Patch one cached queue row in place (#960): apply the known
   * effect of a successful per-row action, and drop the row when
   * its issues list becomes empty. No refetch follows.
   */
  const patchQueueItem = (
    recipeId: string,
    patch: (item: AdminDataQualityItem) => AdminDataQualityItem,
  ) => {
    queryClient.setQueryData<AdminDataQualityResponse>(
      queryKeys.adminDataQuality(),
      current => {
        /* c8 ignore next 3 -- a row action fires only on a row the queue query rendered, so the cache entry always exists when a patch runs */
        if (!current) {
          return current;
        }
        return {
          ...current,
          items: current.items
            .map(item => (item.recipeId === recipeId ? patch(item) : item))
            .filter(item => item.issues.length > 0),
        };
      },
    );
  };

  const withoutIssue = (
    item: AdminDataQualityItem,
    issue: AdminDataQualityItem['issues'][number],
  ): AdminDataQualityItem => ({
    ...item,
    issues: item.issues.filter(kind => kind !== issue),
  });

  const generateImageMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.generateImage(recipeId),
    // Success means an image is attached (the server answers
    // non-2xx for every other outcome, #903). The result carries
    // no image URL, so the cached `imageUrl` is left as it is;
    // only the settled `no-image` issue is removed.
    onSuccess: (_result, recipeId) => {
      patchQueueItem(recipeId, item => withoutIssue(item, 'no-image'));
    },
  });
  const [linkingNotice, setLinkingNotice] = useState<string | null>(null);
  // #1081 tranche 2b: the last run-linking result's resolved
  // collectives, shown in the section below so the admin sees what
  // the pass expanded (term, step, ingredients) without opening
  // the recipe. Replaced on every linking run — a run that resolved
  // none clears the previous run's list.
  const [linkingResolutions, setLinkingResolutions] =
    useState<LinkingResolutions | null>(null);
  const runLinkingMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.runLinking(recipeId),
    // A successful linking pass (or the already-linked skip)
    // settles `never-linked`. What the new links do to the row's
    // editorial warnings cannot be derived from the result, so
    // the warnings are left untouched rather than recomputed.
    onSuccess: (result, recipeId) => {
      // #1077: a matcher-only fallback persisted its links, so the
      // row still settles — but the degradation must stay visible
      // instead of reading as a full AI linking pass.
      setLinkingNotice(result.notice ?? null);
      setLinkingResolutions({
        recipeId,
        collectives: result.resolvedCollectives ?? [],
        rewordedSteps: result.rewordedSteps ?? [],
      });
      patchQueueItem(recipeId, item => withoutIssue(item, 'never-linked'));
    },
  });
  const setProvenanceMutation = useMutation({
    mutationFn: ({
      recipeId,
      provenance,
    }: {
      recipeId: string;
      provenance: AdminDataQualityProvenance;
    }) => eciperay.admin.setProvenance(recipeId, provenance),
    onSuccess: (_result, {recipeId, provenance}) => {
      patchQueueItem(recipeId, item => {
        const patched = withoutIssue(
          {...item, provenance},
          'no-provenance',
        );
        return {
          ...patched,
          // Make-public requires provenance (#831): a set record
          // satisfies it on any non-public recipe.
          canMakePublic: patched.visibility !== 'public',
        };
      });
    },
  });
  const rewordMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.reword(recipeId),
    // Reword lands as a NEW version and the result names it: the
    // row's version (and with it the warnings' editor deep links)
    // moves to the reworded version. Whether the new wording
    // clears any warning is unknowable from the result, so the
    // issues and warnings stay exactly as they were.
    onSuccess: (result, recipeId) => {
      const {versionId} = result;
      if (versionId) {
        patchQueueItem(recipeId, item => ({...item, versionId}));
      }
    },
  });
  const makePublicMutation = useMutation({
    mutationFn: (recipeId: string) => eciperay.admin.makePublic(recipeId),
    onSuccess: (_result, recipeId) => {
      patchQueueItem(recipeId, item => ({
        ...item,
        visibility: 'public',
        // Reword is private-only and make-public is spent once the
        // recipe is public (#831).
        canReword: false,
        canMakePublic: false,
      }));
    },
  });

  /**
   * Nutrition matching (#1051): a confirm or reject settles the
   * ingredient's pending match, so the match leaves the cached
   * response in place — the same patch-in-place pattern as the
   * per-row recipe actions (#960), no queue refetch.
   */
  const patchNutritionMatches = (
    patch: (
      matches: AdminDataQualityResponse['nutritionMatches'],
    ) => AdminDataQualityResponse['nutritionMatches'],
  ) => {
    queryClient.setQueryData<AdminDataQualityResponse>(
      queryKeys.adminDataQuality(),
      current => {
        /* c8 ignore next 3 -- a match action fires only on a match the queue query rendered, so the cache entry always exists when a patch runs (same reasoning as patchQueueItem, #960) */
        if (!current) {
          return current;
        }
        return {
          ...current,
          /* c8 ignore next -- the server always sends nutritionMatches; the fallback only guards hand-built cache entries */
          nutritionMatches: patch(current.nutritionMatches ?? []),
        };
      },
    );
  };
  const confirmNutritionMatchMutation = useMutation({
    mutationFn: ({
      nutritionId,
      candidateId,
    }: {
      nutritionId: string;
      candidateId: string;
    }) => eciperay.admin.confirmNutritionMatch(nutritionId, candidateId),
    onSuccess: (_result, {nutritionId}) => {
      patchNutritionMatches(matches =>
        matches.filter(match => match.nutritionId !== nutritionId),
      );
    },
  });
  const rejectNutritionMatchMutation = useMutation({
    mutationFn: (nutritionId: string) =>
      eciperay.admin.rejectNutritionMatch(nutritionId),
    onSuccess: (_result, nutritionId) => {
      patchNutritionMatches(matches =>
        matches.filter(match => match.nutritionId !== nutritionId),
      );
    },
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
  // resolves `false` or rejects renders the page's own failure toast,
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

  const pageProps: AdminDataQualityContentProps['pageProps'] = {
    onGenerateImage: recipeId =>
      runAction(() => generateImageMutation.mutateAsync(recipeId)),
    onRunLinking: recipeId =>
      runAction(() => runLinkingMutation.mutateAsync(recipeId)),
    onSetProvenance: (recipeId, provenance) =>
      runAction(() =>
        setProvenanceMutation.mutateAsync({recipeId, provenance}),
      ),
    onReword: recipeId =>
      runAction(() => rewordMutation.mutateAsync(recipeId)),
    onMakePublic: recipeId =>
      runAction(() => makePublicMutation.mutateAsync(recipeId)),
    onConfirmNutritionMatch: (nutritionId, candidateId) =>
      runAction(() =>
        confirmNutritionMatchMutation.mutateAsync({
          nutritionId,
          candidateId,
        }),
      ),
    onRejectNutritionMatch: nutritionId =>
      runAction(() => rejectNutritionMatchMutation.mutateAsync(nutritionId)),
  };

  const contentProps: Omit<AdminDataQualityContentProps, 'pageProps'> = {
    linkingNotice,
    linkingResolutions,
    backfillResults,
    backfillFailed,
    backfillPending: backfillAllMutation.isPending,
    onBackfillAll: () => {
      backfillAllMutation.mutate();
    },
  };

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
          <Suspense
            fallback={
              <AdminDataQualityPage
                {...pageProps}
                adminNav={buildAdminNav('data-quality')}
                rows={[]}
                loading
                nutritionMatches={[]}
              />
            }
          >
            <AdminDataQualityContent {...contentProps} pageProps={pageProps} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/**
 * The queue section (#1229 tranche 1): the host's one read, converted
 * to `useSuspenseQuery`. The query is an ungated read — the
 * `/admin/data-quality` SSR loader prefetches the same key, so a
 * server-rendered arrival settles from the dehydrated cache without
 * suspending — and a failure throws to the section's
 * QueryErrorBoundary in the host. Mutations and the linking/backfill
 * state stay in the host (reads only convert); this component
 * receives them as props and supplies the queue data.
 */
type AdminDataQualityContentProps = {
  linkingNotice: string | null;
  linkingResolutions: LinkingResolutions | null;
  backfillResults: AdminDataQualityImageBackfillResult[] | null;
  backfillFailed: boolean;
  backfillPending: boolean;
  onBackfillAll: () => void;
  pageProps: Omit<
    AdminDataQualityPageProps,
    'adminNav' | 'loading' | 'nutritionMatches' | 'rows'
  >;
};

const AdminDataQualityContent = ({
  linkingNotice,
  linkingResolutions,
  backfillResults,
  backfillFailed,
  backfillPending,
  onBackfillAll,
  pageProps,
}: AdminDataQualityContentProps) => {
  const {data} = useSuspenseQuery({
    queryKey: queryKeys.adminDataQuality(),
    queryFn: () => eciperay.admin.dataQuality(),
  });

  const rows: AdminDataQualityRow[] = (data?.items ?? []).map(item => ({
    recipeId: item.recipeId,
    versionId: item.versionId,
    title: item.title,
    ownerEmail: item.ownerEmail,
    visibility: item.visibility,
    imageUrl: item.imageUrl,
    provenance: item.provenance,
    // The published @spudly/ui (17.0.0) does not carry the
    // 'needs-reword' issue kind yet — design-system #1131 adds it to
    // AdminDataQualityIssueKind but no release containing it has
    // shipped, and the DS page has no label or section for the kind.
    // The kind the server queue adds for a failed import-time reword
    // (#970) is therefore filtered at this host boundary: the row
    // still renders under its other issues and the DS reword action
    // (offered on private rows) still covers it. Remove this filter
    // once the published @spudly/ui carries 'needs-reword'.
    issues: item.issues.filter(
      (kind): kind is AdminDataQualityRow['issues'][number] =>
        kind !== 'needs-reword',
    ),
    warnings: item.warnings.map(
      (warning): AdminDataQualityWarning => ({
        ...warning,
        editorHref: `/recipes/${item.recipeId}/versions/${item.versionId}/edit`,
      }),
    ),
  }));

  const nutritionMatchRows: AdminDataQualityNutritionMatch[] = (
    data?.nutritionMatches ?? []
  ).map(match => ({
    nutritionId: match.nutritionId,
    ingredientName: match.ingredientName,
    usageCount: match.usageCount,
    candidates: match.candidates.map(candidate => ({
      candidateId: candidate.candidateId,
      provenance: candidate.provenance,
      sourceRef: candidate.sourceRef,
      sourceDataset: candidate.sourceDataset,
      sourceBrand: candidate.sourceBrand,
      matchedName: candidate.matchedName,
      score: candidate.score,
      caloriesKcal: candidate.caloriesKcal,
      proteinG: candidate.proteinG,
      carbsG: candidate.carbsG,
      fiberG: candidate.fiberG,
      fatG: candidate.fatG,
      sodiumMg: candidate.sodiumMg,
    })),
  }));

  const noImageCount = (data?.items ?? []).filter(item =>
    item.issues.includes('no-image'),
  ).length;

  // The resolutions name their recipe by ID; its title comes from
  // the current queue. The run that produced them may have settled
  // the row's last issue and patched it out of the queue, in which
  // case the generic fallback title shows instead.
  const linkingTitle =
    (data?.items ?? []).find(
      item => item.recipeId === linkingResolutions?.recipeId,
    )?.title ?? 'Recipe';

  return (
    <>
      {linkingNotice && (
        <section aria-label="Linking notice">
          <p role="alert">{linkingNotice}</p>
        </section>
      )}
      {linkingResolutions && linkingResolutions.collectives.length > 0 && (
        <section aria-label="Resolved collective references">
          <h2>Resolved collective references</h2>
          <p>
            {linkingTitle}: the linking pass resolved these
            collective references:
          </p>
          <ul aria-label="Resolved collectives">
            {linkingResolutions.collectives.map(collective => (
              <li
                key={`${collective.stepNumber}-${collective.term}`}
              >{`Step ${collective.stepNumber}: "${collective.term}" → ${collective.ingredientNames.join(', ')}`}</li>
            ))}
          </ul>
          {linkingResolutions.rewordedSteps.length > 0 && (
            <>
              <p>
                These step texts were reworded to name the ingredients
                explicitly and applied as a new version of the recipe:
              </p>
              <ul aria-label="Reworded steps">
                {linkingResolutions.rewordedSteps.map(step => (
                  <li
                    key={step.stepNumber}
                  >{`Step ${step.stepNumber}: ${step.text}`}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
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
            disabled={backfillPending || noImageCount === 0}
            onClick={onBackfillAll}
          >
            {backfillPending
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
      <AdminDataQualityPage
        {...pageProps}
        adminNav={buildAdminNav('data-quality')}
        rows={rows}
        loading={false}
        nutritionMatches={nutritionMatchRows}
      />
    </>
  );
};
