/**
 * Lookup orchestration for the #1051 chain, tiers 1-2:
 *
 *   1. USDA FoodData Central (skipped entirely when no API key is
 *      configured — see nutritionConfig).
 *   2. Open Food Facts — only on a USDA no-match.
 *
 * The third tier (a one-time stored AI estimate) and the cache live
 * in ingredientNutritionCache.ts / aiEstimate.ts (tranche 3); this
 * module returns `no_match` for them to handle and never invents
 * values. A candidate
 * below the auto-accept threshold is returned as `unconfirmed`
 * candidates for the DQ confirmation tranche — never as a match
 * (approved plan, open question 3a).
 *
 * Per-source failures are caught and recorded in `sourceErrors`: one
 * source being down must not fail the lookup or lose the other tier.
 */

import {serverLog} from '../posthogLogs.js';

import {searchFoodDataCentral} from './foodDataCentral.js';
import {AUTO_ACCEPT_THRESHOLD, normalizeIngredientName} from './matching.js';
import {getNutritionConfig, type NutritionConfig} from './nutritionConfig.js';
import {searchOpenFoodFacts} from './openFoodFacts.js';
import type {IngredientNutritionRow, NutritionCandidate} from './types.js';

type NutritionSearchFn = (
  query: string,
) => Promise<NutritionCandidate[]>;

export type IngredientNutritionLookupDeps = {
  config?: NutritionConfig;
  /** Injectable for tests; defaults to the real USDA client. */
  searchUsda?: NutritionSearchFn;
  /** Injectable for tests; defaults to the real OFF client. */
  searchOff?: NutritionSearchFn;
  now?: () => Date;
};

export type IngredientNutritionLookupResult =
  | {
      kind: 'matched';
      normalizedName: string;
      candidate: NutritionCandidate;
      /** Every ranked candidate from the winning source, best first. */
      candidates: NutritionCandidate[];
      sourceErrors: string[];
    }
  | {
      kind: 'unconfirmed';
      normalizedName: string;
      /** Best-effort candidates below the threshold, best first. */
      candidates: NutritionCandidate[];
      sourceErrors: string[];
    }
  | {
      kind: 'no_match';
      normalizedName: string;
      candidates: [];
      sourceErrors: string[];
    };

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const lookupIngredientNutrition = async (
  name: string,
  deps: IngredientNutritionLookupDeps = {},
): Promise<IngredientNutritionLookupResult> => {
  const config = deps.config ?? getNutritionConfig();
  const normalizedName = normalizeIngredientName(name);
  const sourceErrors: string[] = [];

  const searchUsda =
    deps.searchUsda ??
    ((query: string) => searchFoodDataCentral(query, {config}));
  const searchOff =
    deps.searchOff ??
    ((query: string) => searchOpenFoodFacts(query, {config}));

  if (!deps.searchUsda && !config.usdaApiKey) {
    serverLog(
      'warn',
      'USDA nutrition tier skipped: USDA_FDC_API_KEY is not set',
      {ingredient: normalizedName},
    );
  }

  let usdaCandidates: NutritionCandidate[] = [];
  try {
    usdaCandidates = await searchUsda(name);
  } catch (error) {
    sourceErrors.push(`usda: ${errorMessage(error)}`);
    serverLog('warn', 'USDA nutrition search failed; falling back to OFF', {
      ingredient: normalizedName,
    });
  }
  const bestUsda = usdaCandidates[0];
  if (bestUsda && bestUsda.score >= AUTO_ACCEPT_THRESHOLD) {
    return {
      kind: 'matched',
      normalizedName,
      candidate: bestUsda,
      candidates: usdaCandidates,
      sourceErrors,
    };
  }

  // USDA no-match (no candidates, or none confident enough): OFF tier.
  let offCandidates: NutritionCandidate[] = [];
  try {
    offCandidates = await searchOff(name);
  } catch (error) {
    sourceErrors.push(`off: ${errorMessage(error)}`);
    serverLog('warn', 'Open Food Facts nutrition search failed', {
      ingredient: normalizedName,
    });
  }
  const bestOff = offCandidates[0];
  if (bestOff && bestOff.score >= AUTO_ACCEPT_THRESHOLD) {
    return {
      kind: 'matched',
      normalizedName,
      candidate: bestOff,
      candidates: offCandidates,
      sourceErrors,
    };
  }

  const unconfirmed = [...usdaCandidates, ...offCandidates].sort(
    (a, b) => b.score - a.score,
  );
  if (unconfirmed.length > 0) {
    return {kind: 'unconfirmed', normalizedName, candidates: unconfirmed, sourceErrors};
  }
  return {kind: 'no_match', normalizedName, candidates: [], sourceErrors};
};

/**
 * Map an accepted (or, for the DQ tranche, an unconfirmed) candidate
 * to the `ingredient_nutrition` insert shape from migration 039,
 * with provenance recorded per stored value: the FDC id / OFF code in
 * `sourceRef`, plus the USDA dataset and brand where applicable.
 */
export const toIngredientNutritionRow = (
  candidate: NutritionCandidate,
  normalizedName: string,
  matchStatus: 'auto' | 'unconfirmed',
  now: Date = new Date(),
): IngredientNutritionRow => ({
  normalizedName,
  displayName: candidate.matchedName,
  caloriesKcal: candidate.values.caloriesKcal,
  proteinG: candidate.values.proteinG,
  carbsG: candidate.values.carbsG,
  fiberG: candidate.values.fiberG,
  fatG: candidate.values.fatG,
  sodiumMg: candidate.values.sodiumMg,
  sugarG: candidate.values.sugarG,
  provenance: candidate.provenance,
  sourceRef: candidate.sourceRef,
  sourceDataset: candidate.sourceDataset,
  sourceBrand: candidate.sourceBrand,
  matchStatus,
  matchedName: candidate.matchedName,
  portions: candidate.portions ?? [],
  portionsAreAiEstimate: false,
  lastCheckedAt: now.toISOString(),
});
