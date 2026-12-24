/**
 * Nutrition-coverage resolution for AI fix-up passes (#1386).
 *
 * The import pipeline's coverage resolution is ONE callable path:
 * `refreshRecipeNutrition` — source portions, serving-size/label
 * matching, the DB reference-weight store (#1382/#1383), garnish
 * defaults (#1384), and the flagged AI-estimate fallback (#1385), in
 * that order. AI fix-up passes that create, modify, split, or re-link
 * ingredients after import (ingredient linking, repair, rewording,
 * AI tweaks) must run that same path for the version they touch —
 * never a copy of it — so an ingredient a fix-up creates or changes
 * comes out countable (or explicitly flagged estimated) exactly as
 * an imported ingredient would.
 *
 * A fix-up must also not reduce coverage silently: when a version
 * that was fully counted (`ready`) recomputes to `partial`/`failed`
 * after a fix-up (e.g. the pass renamed an ingredient to a name no
 * source matches and estimation failed), the loss is surfaced here
 * as an explicit `coverageLoss` flag on the summary and a warning
 * log, and the stored nutrition itself carries the partial status
 * and its disclaimer — never a confident total over a subset.
 */

import type {NutritionInfo} from '@eciperay/types';

import {query as defaultQuery} from '../../db/query.js';
import {serverLog} from '../posthogLogs.js';
import {
  refreshRecipeNutrition,
  scheduleNutritionRefresh,
  type RefreshRecipeNutritionDeps,
} from '../refreshRecipeNutrition.js';

type QueryFn = typeof defaultQuery;

export type FixupCoverageSummary = {
  versionId: string;
  /** The recomputed status, or `failed` when the refresh itself failed. */
  status: 'ready' | 'partial' | 'failed';
  /** True when any counted value came from a flagged AI estimate. */
  containsAiEstimate: boolean | null;
  /**
   * True when the version was fully counted before the fix-up and
   * is not fully counted after it — the coverage loss a fix-up must
   * surface instead of silently producing a partial recipe.
   */
  coverageLoss: boolean;
};

/** Pure comparison behind the coverage-loss flag (#1386). */
export const summarizeFixupCoverage = (
  versionId: string,
  previous: NutritionInfo | null,
  after: NutritionInfo | null,
): FixupCoverageSummary => ({
  versionId,
  // A recomputed row only ever carries ready/partial; any other
  // status (pending, or a failed refresh returning null) is a
  // failure outcome for the fix-up's coverage.
  status:
    after?.status === 'ready' || after?.status === 'partial'
      ? after.status
      : 'failed',
  containsAiEstimate: after ? (after.containsAiEstimate ?? null) : null,
  coverageLoss:
    previous?.status === 'ready' &&
    (after === null || after.status !== 'ready'),
});

/**
 * Run the shared coverage resolution for a version an AI fix-up pass
 * just touched, and report what it found. Never throws: a refresh
 * failure is itself a coverage outcome (`failed`, and a loss when
 * the version was previously ready) — the fix-up's own result must
 * not be lost because nutrition could not be recomputed, but the
 * failure is logged and flagged, never swallowed silently.
 */
export const runFixupNutritionCoverage = async (
  versionId: string,
  options: {
    previousNutrition?: NutritionInfo | null;
    queryFn?: QueryFn;
    deps?: RefreshRecipeNutritionDeps;
  } = {},
): Promise<FixupCoverageSummary> => {
  /* c8 ignore next -- callers in tests always inject queryFn; the default is the production DB query, which no unit test may call */
  const queryFn = options.queryFn ?? defaultQuery;
  let after: NutritionInfo | null = null;
  try {
    after = await refreshRecipeNutrition(versionId, queryFn, options.deps);
  } catch (error) {
    serverLog('warn', 'AI fix-up nutrition coverage refresh failed', {
      versionId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
  const summary = summarizeFixupCoverage(
    versionId,
    options.previousNutrition ?? null,
    after,
  );
  if (summary.coverageLoss) {
    serverLog(
      'warn',
      'AI fix-up reduced nutrition coverage: a previously counted recipe is now partial',
      {versionId, status: summary.status},
    );
  } else if (summary.status === 'partial') {
    serverLog('warn', 'AI fix-up nutrition coverage is partial', {
      versionId,
      status: summary.status,
    });
  }
  return summary;
};

/**
 * Schedule the shared coverage resolution for a version an AI fix-up
 * pass just persisted, for the fire-and-forget call sites that match
 * the save paths' pattern (the refresh is deferred and logged on
 * failure by `scheduleNutritionRefresh`). This is the same callable
 * path as `runFixupNutritionCoverage`, only deferred — there is no
 * second implementation.
 */
export const scheduleFixupNutritionCoverage = (
  versionId: string,
  queryFn: QueryFn = defaultQuery,
): void => {
  scheduleNutritionRefresh(versionId, queryFn);
};
