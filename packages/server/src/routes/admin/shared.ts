import type {
  AdminDataQualityItem,
  AdminDataQualityWarning,
  RecipeDetail,
} from '@eciperay/types';
import {computeRecipeWarnings} from '@eciperay/client/recipeWarnings';

import {query as defaultQuery} from '../../db/query.js';
import {mapRowToRecipeDetail} from '../../lib/mapRowToRecipeDetail.js';
import {
  ADMIN_REWORD_CHANGE_SUMMARY,
  IMPORT_REWORD_CHANGE_SUMMARY,
  IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
} from '../../lib/rewordRecipe.js';
import {GET_RECIPE_DETAIL_SQL} from '../recipes/queries.js';

type QueryFn = typeof defaultQuery;

/**
 * Shared loading for the admin data-quality routes (#831): the queue
 * spans ALL users' recipes, so rows are loaded by recipe id alone and
 * the owner is resolved from the recipes row — never from the caller
 * (the caller is the admin, not the owner). Owner-scoped helpers are
 * then called with the OWNER's id, exactly as the #535 image backfill
 * script does.
 */
export type AdminRecipeContext = {
  detail: RecipeDetail;
  ownerId: string;
  ownerEmail: string;
  ownerSupabaseUid: string;
  // #969: the owner's internal/test flag — admin actions that would
  // publish the recipe (make-public) must refuse for flagged owners.
  ownerIsInternalTest: boolean;
};

const OWNER_SQL = `
  select r.user_id as owner_id, u.email as owner_email,
         u.supabase_uid as owner_supabase_uid,
         u.is_internal_test as owner_is_internal_test
  from recipes r
  join users u on u.id = r.user_id
  where r.id = $1
`;

export const loadAdminRecipeContext = async (
  recipeId: string,
  queryFn: QueryFn,
): Promise<AdminRecipeContext | null> => {
  const ownerResult = await queryFn<{
    owner_id: string;
    owner_email: string;
    owner_supabase_uid: string;
    owner_is_internal_test?: boolean | null;
  }>(OWNER_SQL, [recipeId]);
  const owner = ownerResult.rows[0];
  if (!owner) {
    return null;
  }
  const ownerId = owner.owner_id;
  const detailResult = await queryFn(GET_RECIPE_DETAIL_SQL, [
    recipeId,
    ownerId,
  ]);
  const row = detailResult.rows[0];
  if (!row) {
    return null;
  }
  const detail = mapRowToRecipeDetail(
    row as Parameters<typeof mapRowToRecipeDetail>[0],
  );
  return {
    detail,
    ownerId,
    ownerEmail: owner.owner_email,
    ownerSupabaseUid: owner.owner_supabase_uid,
    ownerIsInternalTest: owner.owner_is_internal_test === true,
  };
};

/** True when no instruction of the version carries any ingredient link. */
export const isNeverLinked = (detail: RecipeDetail): boolean =>
  detail.ingredients.length > 0 &&
  detail.instructions.every(
    instruction => (instruction.ingredientReferences ?? []).length === 0,
  );

/**
 * Project a recipe detail into its data-quality queue item, or null
 * when the recipe has no issue (warnings or missing data) and does
 * not belong in the queue.
 */
export const toDataQualityItem = (
  detail: RecipeDetail,
  owner: {ownerId: string; ownerEmail: string; ownerIsInternalTest?: boolean},
): AdminDataQualityItem | null => {
  const warnings = computeRecipeWarnings(detail) as AdminDataQualityWarning[];
  const issues: AdminDataQualityItem['issues'] = [];
  // #970: an import whose reword step failed lands private with the
  // failure recorded as its first version's change summary — that
  // record flags it for this queue until a reword succeeds (the admin
  // reword action's own change summary then replaces it). A recipe
  // already reworded (at import, or by the admin action) is not
  // offered a redundant reword.
  const changeSummary = detail.activeVersionChangeSummary ?? null;
  const needsReword = changeSummary === IMPORT_REWORD_FAILED_CHANGE_SUMMARY;
  const alreadyReworded =
    changeSummary === IMPORT_REWORD_CHANGE_SUMMARY ||
    changeSummary === ADMIN_REWORD_CHANGE_SUMMARY;
  if (needsReword) {
    issues.push('needs-reword');
  }
  if (!detail.imageUrl) {
    issues.push('no-image');
  }
  if (!detail.provenance) {
    issues.push('no-provenance');
  }
  if (isNeverLinked(detail)) {
    issues.push('never-linked');
  }
  for (const warning of warnings) {
    issues.push(warning.kind);
  }
  if (issues.length === 0) {
    return null;
  }
  return {
    recipeId: detail.id,
    versionId: detail.versionId,
    title: detail.title,
    ownerId: owner.ownerId,
    ownerEmail: owner.ownerEmail,
    visibility: detail.visibility,
    imageUrl: detail.imageUrl,
    provenance: detail.provenance ?? null,
    warnings,
    issues,
    // Stephen's #831 answers (2026-12-03): reword is offered on
    // private recipes only; make-public requires provenance first
    // (an explicit `unknown` provenance satisfies it, since the
    // record is then non-null).
    canReword: detail.visibility === 'private' && !alreadyReworded,
    // #969: a flagged (internal/test) owner's recipe can never be made
    // public, so the action is not offered for their recipes at all —
    // and adminMakePublic refuses it server-side regardless.
    canMakePublic:
      detail.visibility !== 'public' &&
      !!detail.provenance &&
      owner.ownerIsInternalTest !== true,
  };
};
