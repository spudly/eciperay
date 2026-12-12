import type {RecipeProvenance, RecipeVisibility} from './recipe.js';

/**
 * Admin data-quality queue (#831): recipes across ALL users with
 * warnings or missing data, plus the in-page mechanical fixes.
 *
 * Issue kinds are the union of the missing-data flags the aggregate
 * endpoint computes (no image, no provenance, never linked) and the
 * warning kinds from the shared warnings engine
 * (`packages/client/src/recipeWarnings.ts`, `RecipeWarning['kind']`).
 */
export type AdminDataQualityIssueKind =
  | 'no-image'
  | 'no-provenance'
  | 'never-linked'
  | 'needs-reword'
  | 'unmentioned-ingredient'
  | 'missing-ingredient'
  | 'collective-mention';

/** One warning on a queued recipe, mirroring the client's RecipeWarning. */
export type AdminDataQualityWarning =
  | {kind: 'unmentioned-ingredient'; ingredientName: string}
  | {kind: 'missing-ingredient'; ingredientName: string; stepNumber: number}
  | {kind: 'collective-mention'; term: string; stepNumber: number};

export type AdminDataQualityItem = {
  recipeId: string;
  versionId: string;
  title: string;
  ownerId: string;
  ownerEmail: string;
  visibility: RecipeVisibility;
  imageUrl: string | null;
  provenance: RecipeProvenance | null;
  warnings: AdminDataQualityWarning[];
  /** Every issue kind applying to this recipe (warnings + missing data). */
  issues: AdminDataQualityIssueKind[];
  /**
   * AI reword is offered on PRIVATE recipes only (#831, Stephen's
   * 2026-12-03 answer): rewording happens while a recipe is still
   * private, before it can be made public.
   */
  canReword: boolean;
  /**
   * Make-public requires provenance (#831, Stephen's 2026-12-03
   * answer): false while provenance is null — the row must set
   * provenance first (an explicit `unknown` source satisfies it).
   */
  canMakePublic: boolean;
};

export type AdminDataQualityResponse = {
  items: AdminDataQualityItem[];
};

/** Result of one admin action on one recipe. */
export type AdminDataQualityActionResult = {
  recipeId: string;
  /** Machine outcome of the underlying flow, e.g. the image outcome. */
  outcome: string;
  /** Present when the action created a new recipe version (reword). */
  versionId?: string;
  /**
   * Human-readable notice about a degraded-but-successful action
   * (#1077: run-linking fell back to text matching only because the
   * AI service was unavailable).
   */
  notice?: string;
  /**
   * Collective references the run-linking action resolved (#1081
   * tranche 2b), expanded for display: the term as written, the
   * step it appears in, and the names of the ingredients it
   * expanded to. Present (possibly empty) on run-linking results
   * only, so the page can show what was resolved.
   */
  resolvedCollectives?: {
    term: string;
    stepNumber: number;
    ingredientNames: string[];
  }[];
  /**
   * Step texts the run-linking action applied as a NEW VERSION
   * (#1081 final tranche): the DQ action is the one surface that
   * applies rewordings directly. Present (possibly empty) on
   * run-linking results only.
   */
  rewordedSteps?: {
    stepNumber: number;
    text: string;
  }[];
};

/**
 * One recipe's result in a Backfill all run (#903): the outcome of
 * the same auto-generation flow the per-entry Generate image action
 * runs, reported per recipe so a failure is visible in the page
 * instead of silent (#826's root defect).
 */
export type AdminDataQualityImageBackfillResult = {
  recipeId: string;
  title: string;
  /** Machine outcome of the auto-generation flow, e.g. `attached`. */
  outcome: string;
};

/** Backfill all (#903): every no-image queue entry, processed sequentially. */
export type AdminDataQualityImageBackfillResponse = {
  results: AdminDataQualityImageBackfillResult[];
};
